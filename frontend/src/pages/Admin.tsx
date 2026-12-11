import { useEffect, useState } from 'react'
import { Plus, Edit2, CheckCircle, XCircle, Settings } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  getDimensiones, createDimension, updateDimension,
  getCoordinaciones, type Dimension, type Coordinacion
} from '../services/api'
import PageHeader from '../components/PageHeader'

export default function Admin() {
  const [tab, setTab] = useState<'dimensiones' | 'coordinaciones'>('dimensiones')
  const [dimensiones, setDimensiones] = useState<Dimension[]>([])
  const [coordinaciones, setCoordinaciones] = useState<Coordinacion[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Dimension | null>(null)
  const [form, setForm] = useState({ nombre: '', descripcion: '', activa: true })
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    Promise.all([getDimensiones(), getCoordinaciones()])
      .then(([d, c]) => { setDimensiones(d); setCoordinaciones(c) })
      .catch(() => toast.error('Error cargando catálogos'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const openCreate = () => { setEditing(null); setForm({ nombre: '', descripcion: '', activa: true }); setShowForm(true) }
  const openEdit = (d: Dimension) => { setEditing(d); setForm({ nombre: d.nombre, descripcion: d.descripcion ?? '', activa: d.activa }); setShowForm(true) }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.nombre.trim()) { toast.error('El nombre es obligatorio'); return }
    setSaving(true)
    try {
      if (editing) { await updateDimension(editing.id, form); toast.success('Dimensión actualizada') }
      else { await createDimension(form); toast.success('Dimensión creada') }
      setShowForm(false); load()
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? 'Error al guardar')
    } finally { setSaving(false) }
  }

  const toggleActiva = async (d: Dimension) => {
    try {
      await updateDimension(d.id, { activa: !d.activa })
      toast.success(d.activa ? 'Dimensión desactivada' : 'Dimensión activada')
      load()
    } catch { toast.error('Error actualizando') }
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Administración" subtitle="Gestión de catálogos del sistema" />

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-surface rounded-lg w-fit">
        {(['dimensiones', 'coordinaciones'] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); setShowForm(false) }}
            className={`px-4 py-2 rounded-md text-sm font-medium capitalize transition-all
              ${tab === t ? 'bg-teal text-navy' : 'text-gray-400 hover:text-white'}`}>
            {t}
          </button>
        ))}
      </div>

      {/* Dimensiones */}
      {tab === 'dimensiones' && (
        <>
          <div className="flex justify-end">
            <button className="btn-primary" onClick={openCreate}><Plus size={16} /> Nueva dimensión</button>
          </div>

          {showForm && (
            <div className="card border-teal/40">
              <h3 className="text-teal font-semibold mb-4">{editing ? 'Editar dimensión' : 'Nueva dimensión'}</h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="label">Nombre *</label>
                  <input className="input-field" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Socioeconómica" />
                </div>
                <div>
                  <label className="label">Descripción</label>
                  <textarea className="input-field" rows={2} value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} placeholder="Descripción opcional" />
                </div>
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="activa" checked={form.activa} onChange={e => setForm({ ...form, activa: e.target.checked })} className="accent-teal" />
                  <label htmlFor="activa" className="text-sm text-gray-300">Dimensión activa</label>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Guardando…' : editing ? 'Actualizar' : 'Crear dimensión'}</button>
                  <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancelar</button>
                </div>
              </form>
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-2 border-teal border-t-transparent" /></div>
          ) : (
            <div className="space-y-2">
              {dimensiones.map(d => (
                <div key={d.id} className={`card flex items-center justify-between gap-3 ${!d.activa ? 'opacity-50' : ''}`}>
                  <div className="flex items-center gap-3">
                    {d.activa
                      ? <CheckCircle size={16} className="text-teal flex-shrink-0" />
                      : <XCircle size={16} className="text-gray-600 flex-shrink-0" />}
                    <div>
                      <p className="text-white font-medium text-sm">{d.nombre}</p>
                      {d.descripcion && <p className="text-gray-500 text-xs">{d.descripcion}</p>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="text-gray-400 hover:text-teal p-1 transition-colors" onClick={() => openEdit(d)}>
                      <Edit2 size={14} />
                    </button>
                    <button
                      className={`text-xs px-2 py-1 rounded border transition-colors ${d.activa ? 'border-red-500/30 text-red-400 hover:bg-red-500/10' : 'border-teal/30 text-teal hover:bg-teal/10'}`}
                      onClick={() => toggleActiva(d)}
                    >
                      {d.activa ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Coordinaciones (solo lectura por ahora) */}
      {tab === 'coordinaciones' && (
        <div className="space-y-2">
          {loading ? (
            <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-2 border-teal border-t-transparent" /></div>
          ) : coordinaciones.map(c => (
            <div key={c.id} className="card flex items-center gap-3">
              <Settings size={15} className="text-teal flex-shrink-0" />
              <p className="text-white text-sm">{c.nombre}</p>
              <span className={`ml-auto badge ${c.activa ? 'bg-teal/10 text-teal border-teal/20' : 'bg-gray-700 text-gray-500 border-gray-600'}`}>
                {c.activa ? 'Activa' : 'Inactiva'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
