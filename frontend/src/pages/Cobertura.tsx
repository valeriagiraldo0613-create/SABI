import { useEffect, useState } from 'react'
import { Plus, Users, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  getActividades, createCobertura, getCoberturas,
  getCoordinaciones, getProgramas,
  type Actividad, type Coordinacion, type Programa, type Cobertura
} from '../services/api'
import PageHeader from '../components/PageHeader'
import PeriodSelector from '../components/PeriodSelector'

const emptyForm = {
  actividad_id: 0,
  aprendices_impactados: '',
  fichas_impactadas: '',
  coordinacion_id: 0,
  programa_id: 0,
}

export default function Cobertura() {
  const [year, setYear] = useState(2025)
  const [trimestre, setTrimestre] = useState(2)
  const [actividades, setActividades] = useState<Actividad[]>([])
  const [coordinaciones, setCoordinaciones] = useState<Coordinacion[]>([])
  const [programas, setProgramas] = useState<Programa[]>([])
  const [coberturas, setCoberturas] = useState<Cobertura[]>([])
  const [selectedAct, setSelectedAct] = useState<number>(0)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ ...emptyForm })
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setLoading(true)
    Promise.all([
      getActividades({ year, trimestre }),
      getCoordinaciones(),
      getProgramas(),
    ]).then(([acts, coords, progs]) => {
      setActividades(acts)
      setCoordinaciones(coords)
      setProgramas(progs)
      if (acts.length) { setSelectedAct(acts[0].id); loadCoberturas(acts[0].id) }
    }).catch(() => toast.error('Error cargando datos'))
      .finally(() => setLoading(false))
  }, [year, trimestre])

  useEffect(() => {
    // getProgramas no recibe argumentos en el esquema real
    getProgramas().then(setProgramas)
  }, [form.coordinacion_id])

  const loadCoberturas = (actId: number) => {
    getCoberturas(actId).then(setCoberturas).catch(() => setCoberturas([]))
  }

  const selectActividad = (id: number) => {
    setSelectedAct(id)
    loadCoberturas(id)
    setShowForm(false)
  }

  const openForm = () => {
    if (!selectedAct) { toast.error('Selecciona una actividad'); return }
    setForm({ ...emptyForm, actividad_id: selectedAct, coordinacion_id: coordinaciones[0]?.id ?? 0, programa_id: programas[0]?.id ?? 0 })
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const aprendices = Number(form.aprendices_impactados)
    const fichas = Number(form.fichas_impactadas)
    if (!form.coordinacion_id || !form.programa_id || isNaN(aprendices) || isNaN(fichas)) {
      toast.error('Completa todos los campos'); return
    }
    if (aprendices < 0 || fichas < 0) { toast.error('Los valores no pueden ser negativos'); return }
    setSaving(true)
    try {
      await createCobertura(selectedAct, {
        aprendices_impactados: aprendices,
        fichas_impactadas: fichas,
        coordinacion_id: form.coordinacion_id,
        programa_id: form.programa_id,
      })
      toast.success('Cobertura registrada')
      setShowForm(false)
      loadCoberturas(selectedAct)
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? 'Error al guardar')
    } finally { setSaving(false) }
  }

  const actividadSeleccionada = actividades.find(a => a.id === selectedAct)

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Población Impactada"
        subtitle="Registra la cobertura de cada actividad"
        actions={
          <div className="flex items-center gap-3">
            <PeriodSelector year={year} trimestre={trimestre} onYearChange={setYear} onTrimestreChange={setTrimestre} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel izquierdo — lista de actividades */}
        <div className="card space-y-2">
          <p className="text-teal-300 text-xs font-semibold uppercase tracking-wide mb-3">Actividades del periodo</p>
          {loading && <div className="flex justify-center py-6"><div className="animate-spin rounded-full h-7 w-7 border-2 border-teal border-t-transparent" /></div>}
          {!loading && actividades.length === 0 && <p className="text-gray-500 text-sm text-center py-4">Sin actividades en este periodo</p>}
          {actividades.map(a => (
            <button
              key={a.id}
              onClick={() => selectActividad(a.id)}
              className={`w-full text-left rounded-lg px-3 py-2.5 text-sm transition-all border
                ${selectedAct === a.id
                  ? 'bg-teal/15 border-teal/40 text-teal'
                  : 'bg-surface border-transparent text-gray-400 hover:text-white hover:bg-navy-600'
                }`}
            >
              <p className="font-medium truncate">{a.nombre}</p>
              <p className="text-xs opacity-70">{a.dimension.nombre} · {a.fecha}</p>
            </button>
          ))}
        </div>

        {/* Panel derecho — coberturas */}
        <div className="lg:col-span-2 space-y-4">
          {actividadSeleccionada && (
            <div className="card border-teal/30">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-white font-semibold">{actividadSeleccionada.nombre}</h3>
                  <p className="text-gray-500 text-xs mt-0.5">{actividadSeleccionada.dimension.nombre} · {actividadSeleccionada.tipo}</p>
                </div>
                <button className="btn-primary text-sm py-1.5" onClick={openForm}>
                  <Plus size={14} /> Registrar cobertura
                </button>
              </div>
            </div>
          )}

          {/* Formulario */}
          {showForm && (
            <div className="card border-teal/40">
              <h3 className="text-teal font-semibold mb-4">Nueva cobertura</h3>
              <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Aprendices impactados *</label>
                  <input type="number" min="0" className="input-field"
                    value={form.aprendices_impactados}
                    onChange={e => setForm({ ...form, aprendices_impactados: e.target.value })}
                    placeholder="0" />
                </div>
                <div>
                  <label className="label">Fichas impactadas *</label>
                  <input type="number" min="0" className="input-field"
                    value={form.fichas_impactadas}
                    onChange={e => setForm({ ...form, fichas_impactadas: e.target.value })}
                    placeholder="0" />
                </div>
                <div>
                  <label className="label">Coordinación *</label>
                  <select className="input-field" value={form.coordinacion_id}
                    onChange={e => setForm({ ...form, coordinacion_id: Number(e.target.value) })}>
                    <option value={0} disabled>Selecciona</option>
                    {coordinaciones.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Programa de formación *</label>
                  <select className="input-field" value={form.programa_id}
                    onChange={e => setForm({ ...form, programa_id: Number(e.target.value) })}>
                    <option value={0} disabled>Selecciona</option>
                    {programas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                </div>
                <div className="col-span-2 flex gap-2">
                  <button type="submit" className="btn-primary flex-1 justify-center" disabled={saving}>
                    {saving ? 'Guardando…' : 'Registrar cobertura'}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancelar</button>
                </div>
              </form>
              <p className="text-xs text-gray-600 mt-3">
                ⚠ Las participaciones son registros agregados. Un mismo aprendiz puede figurar en múltiples actividades.
              </p>
            </div>
          )}

          {/* Coberturas registradas */}
          {coberturas.length > 0 ? (
            <div className="card">
              <p className="text-teal-300 text-xs font-semibold uppercase tracking-wide mb-3">Coberturas registradas</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-teal/20">
                      <th className="text-left pb-2 text-gray-400 font-medium">Coordinación</th>
                      <th className="text-left pb-2 text-gray-400 font-medium">Programa</th>
                      <th className="text-right pb-2 text-gray-400 font-medium">Aprendices</th>
                      <th className="text-right pb-2 text-gray-400 font-medium">Fichas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coberturas.map(c => (
                      <tr key={c.id} className="border-b border-teal/10 hover:bg-surface/50">
                        <td className="py-2 text-white">{c.coordinacion.nombre}</td>
                        <td className="py-2 text-gray-400">{c.programa?.nombre ?? '—'}</td>
                        <td className="py-2 text-right text-teal font-semibold">{c.aprendices_impactados}</td>
                        <td className="py-2 text-right text-gold">{c.fichas_impactadas}</td>
                      </tr>
                    ))}
                    <tr className="border-t border-teal/30">
                      <td colSpan={2} className="pt-2 text-gray-400 font-semibold">Total</td>
                      <td className="pt-2 text-right text-teal font-bold">
                        {coberturas.reduce((s, c) => s + c.aprendices_impactados, 0)}
                      </td>
                      <td className="pt-2 text-right text-gold font-bold">
                        {coberturas.reduce((s, c) => s + c.fichas_impactadas, 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : selectedAct ? (
            <div className="card text-center py-10 text-gray-500">
              <Users size={32} className="mx-auto mb-2 text-gray-600" />
              <p>Sin coberturas registradas para esta actividad.</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
