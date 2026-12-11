import { useState } from 'react'
import { Sparkles, Loader2, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { getInsights, getDimensiones, getCoordinaciones, type Insight } from '../services/api'
import { useEffect } from 'react'
import PageHeader from '../components/PageHeader'
import PeriodSelector from '../components/PeriodSelector'

const STYLES: Record<string, { bg: string; border: string; icon: string; label: string; labelColor: string }> = {
  destacado:   { bg: 'bg-teal/10',     border: 'border-teal/40',         icon: '🏆', label: 'Destacado',   labelColor: 'text-teal' },
  alerta:      { bg: 'bg-amber-500/10',border: 'border-amber-500/40',    icon: '⚠️', label: 'Alerta',      labelColor: 'text-amber-400' },
  comparacion: { bg: 'bg-blue-500/10', border: 'border-blue-500/40',     icon: '📊', label: 'Comparación', labelColor: 'text-blue-400' },
  tendencia:   { bg: 'bg-purple-500/10',border: 'border-purple-500/40',  icon: '📈', label: 'Tendencia',   labelColor: 'text-purple-400' },
  info:        { bg: 'bg-gray-700/30', border: 'border-gray-600/40',     icon: 'ℹ️', label: 'Info',        labelColor: 'text-gray-400' },
}

export default function Intelligence() {
  const [year, setYear] = useState(2025)
  const [trimestre, setTrimestre] = useState(2)
  const [dimId, setDimId] = useState<number | undefined>()
  const [coordId, setCoordId] = useState<number | undefined>()
  const [insights, setInsights] = useState<Insight[]>([])
  const [dimensiones, setDimensiones] = useState<any[]>([])
  const [coordinaciones, setCoordinaciones] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [ran, setRan] = useState(false)

  useEffect(() => {
    Promise.all([getDimensiones(), getCoordinaciones()]).then(([d, c]) => {
      setDimensiones(d); setCoordinaciones(c)
    })
  }, [])

  const analizar = async () => {
    setLoading(true); setRan(false)
    try {
      const data = await getInsights(year, trimestre, dimId, coordId)
      setInsights(data); setRan(true)
    } catch { toast.error('Error al analizar datos') }
    finally { setLoading(false) }
  }

  const byType = (tipo: string) => insights.filter(i => i.tipo === tipo)

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="SABI Intelligence"
        subtitle="Observaciones automáticas basadas en reglas y datos reales"
        actions={<PeriodSelector year={year} trimestre={trimestre} onYearChange={setYear} onTrimestreChange={setTrimestre} />}
      />

      {/* Descripción */}
      <div className="card border-teal/30 bg-teal/5">
        <div className="flex items-start gap-3">
          <Sparkles size={20} className="text-teal mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-white font-medium text-sm">¿Qué hace SABI Intelligence?</p>
            <p className="text-gray-400 text-sm mt-1 leading-relaxed">
              Analiza los registros del periodo seleccionado y aplica reglas determinísticas para identificar
              dimensiones destacadas, alertas de baja actividad, comparaciones con periodos anteriores y el
              alcance de cada actividad. Cada observación está respaldada por datos reales y verificables.
              No genera predicciones ni conclusiones sin evidencia.
            </p>
          </div>
        </div>
      </div>

      {/* Filtros + botón */}
      <div className="card flex flex-wrap gap-4 items-end">
        <div>
          <label className="label">Dimensión (opcional)</label>
          <select className="input-field w-52" value={dimId ?? ''}
            onChange={e => setDimId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Todas</option>
            {dimensiones.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Coordinación (opcional)</label>
          <select className="input-field w-52" value={coordId ?? ''}
            onChange={e => setCoordId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Todas</option>
            {coordinaciones.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
        <button className="btn-primary" onClick={analizar} disabled={loading}>
          {loading
            ? <><Loader2 size={16} className="animate-spin" /> Analizando…</>
            : ran
              ? <><RefreshCw size={16} /> Re-analizar</>
              : <><Sparkles size={16} /> Analizar periodo</>
          }
        </button>
      </div>

      {/* Resultados */}
      {!ran && !loading && (
        <div className="card text-center py-16 text-gray-500">
          <Sparkles size={40} className="mx-auto mb-3 text-gray-600" />
          <p>Selecciona un periodo y presiona <strong className="text-gray-400">Analizar periodo</strong>.</p>
        </div>
      )}

      {ran && insights.length > 0 && (
        <div className="space-y-4">
          <p className="text-gray-400 text-sm">
            {insights.length} observación{insights.length !== 1 ? 'es' : ''} generada{insights.length !== 1 ? 's' : ''} para Q{trimestre}/{year}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {insights.map((ins, i) => {
              const s = STYLES[ins.tipo] ?? STYLES.info
              return (
                <div key={i} className={`rounded-xl border p-4 ${s.bg} ${s.border}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{s.icon}</span>
                    <span className={`text-xs font-bold uppercase tracking-wider ${s.labelColor}`}>{s.label}</span>
                  </div>
                  <p className="text-white font-semibold text-sm mb-1">{ins.titulo}</p>
                  <p className="text-gray-300 text-sm leading-relaxed">{ins.mensaje}</p>
                  {ins.dato_fuente && (
                    <p className="text-gray-600 text-xs mt-2">
                      📌 Fuente: {ins.dato_fuente}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          <div className="card border-gray-700/50 bg-gray-800/30">
            <p className="text-gray-500 text-xs leading-relaxed">
              <strong className="text-gray-400">Nota metodológica:</strong> Todas las observaciones anteriores se calculan
              aplicando reglas determinísticas sobre los registros reales de la base de datos. No se utilizan servicios
              externos de inteligencia artificial. Las participaciones de aprendices representan registros de cobertura
              agregados: un mismo aprendiz puede aparecer en múltiples actividades.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
