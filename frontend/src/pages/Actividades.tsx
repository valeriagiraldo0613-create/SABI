import { useEffect, useState } from 'react'
import { Plus, Edit2, ChevronDown, ChevronUp, Calendar, Tag } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  getActividades, createActividad, updateActividad,
  getDimensiones, type Actividad, type Dimension
} from '../services/api'
import PageHeader from '../components/PageHeader'
import PeriodSelector from '../components/PeriodSelector'

const TIPOS = ['Taller', 'Evento', 'Deportivo', 'Recreativo', 'Gestión', 'Salud', 'Cultural', 'Otro']

const empty = { nombre: '', objetivo: '', tipo: 'Taller', fecha: '', dimension_id: 0 }

export default function Actividades() {
  const [actividades, setActividades] = useState<Actividad[]>([])
  const [dimensiones, setDimensiones] = useState<Dimension[]>([])
  const [year, setYear] = useState(2025)
  const [trimestre, setTrimestre] = useState(2)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Actividad | null>(null)
  const [form, setForm] = useState({ ...empty })
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const load = () => {
    setLoading(true)
    Promise.all([
      getActividades({ year, trimestre }),
      getDimensiones(true),
    ]).then(([acts, dims]) => {
      setActividades(acts)
      setDimensiones(dims)
      if (dims.length && !form.dimension_id) setForm(f => ({ ...f, dimension_id: dims[0].id }))
    }).catch(() => toast.error('Error cargando actividades')).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [year, trimestre])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...empty, dimension_id: dimensiones[0]?.id ?? 0 })
    setShowForm(true)
  }

  const openEdit = (a: Actividad) => {
    setEditing(a)
    setForm({ nombre: a.nombre, objetivo: a.objetivo, tipo: a.tipo, fecha: a.fecha, dimension_id: a.dimension_id })
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.nombre.trim() || !form.objetivo.trim() || !form.fecha || !form.dimension_id) {
      toast.error('Completa todos los campos obligatorios'); return
    }
    setSaving(true)
    try {
      if (editing) {
        await updateActividad(editing.id, form)
        toast.success('Actividad actualizada')
      } else {
        await createActividad(form)
        toast.success('Actividad registrada')
      }
      setShowForm(false); load()
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? 'Error al guardar')
    } finally { setSaving(false) }
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Actividades"
        subtitle="Registro de actividades de Bienestar al Aprendiz"
        actions={
          <div className="flex items-center gap-3">
            <PeriodSelector year={year} trimestre={trimestre} onYearChange={setYear} onTrimestreChange={setTrimestre} />
            <button className="btn-primary" onClick={openCreate}>
              <Plus size={16} /> Nueva actividad
            </button>
          </div>
        }
      />

      {/* Formulario */}
      {showForm && (
        <div className="card border-teal/40">
          <h3 className="text-teal font-semibold mb-4">{editing ? 'Editar actividad' : 'Registrar nueva actividad'}</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="label">Nombre de la actividad *</label>
              <input className="input-field" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Jornada de Salud Mental" />
            </div>
            <div className="md:col-span-2">
              <label className="label">Objetivo *</label>
              <textarea className="input-field" rows={2} value={form.objetivo} onChange={e => setForm({ ...form, objetivo: e.target.value })} placeholder="Describe el objetivo de la actividad" />
            </div>
            <div>
              <label className="label">Dimensión *</label>
              <select className="input-field" value={form.dimension_id} onChange={e => setForm({ ...form, dimension_id: Number(e.target.value) })}>
                <option value={0} disabled>Selecciona una dimensión</option>
                {dimensiones.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Tipo de actividad *</label>
              <select className="input-field" value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
                {TIPOS.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Fecha *</label>
              <input type="date" className="input-field" value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} />
            </div>
            <div className="flex items-end gap-2">
              <button type="submit" className="btn-primary w-full justify-center" disabled={saving}>
                {saving ? 'Guardando…' : editing ? 'Actualizar' : 'Registrar actividad'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      {/* Lista */}
      {loading ? (
        <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-10 w-10 border-2 border-teal border-t-transparent" /></div>
      ) : actividades.length === 0 ? (
        <div className="card text-center py-16 text-gray-500">
          <Calendar size={36} className="mx-auto mb-3 text-gray-600" />
          <p>No hay actividades registradas para este periodo.</p>
          <button className="btn-primary mt-4 mx-auto" onClick={openCreate}><Plus size={16} /> Registrar primera actividad</button>
        </div>
      ) : (
        <div className="space-y-2">
          {actividades.map(a => (
            <div key={a.id} className="card hover:border-teal/40 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-white font-medium">{a.nombre}</span>
                    <span className="badge bg-teal/15 text-teal border border-teal/25 text-xs">{a.dimension.nombre}</span>
                    <span className="badge bg-surface text-gray-400 border border-gray-700 text-xs">{a.tipo}</span>
                  </div>
                  <p className="text-gray-500 text-xs mt-0.5">{a.fecha}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button className="text-gray-400 hover:text-teal transition-colors p-1" onClick={() => openEdit(a)}>
                    <Edit2 size={15} />
                  </button>
                  <button className="text-gray-400 hover:text-white transition-colors p-1" onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}>
                    {expandedId === a.id ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                </div>
              </div>
              {expandedId === a.id && (
                <div className="mt-3 pt-3 border-t border-teal/10">
                  <p className="text-sm text-gray-400"><span className="text-gray-500 font-medium">Objetivo:</span> {a.objetivo}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
