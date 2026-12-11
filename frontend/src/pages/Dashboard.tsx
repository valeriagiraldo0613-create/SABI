import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'
import { Activity, Users, BookOpen, TrendingUp, Sparkles } from 'lucide-react'
import { getIndicadores, getInsights, type Indicadores, type Insight } from '../services/api'
import StatCard from '../components/StatCard'
import PeriodSelector from '../components/PeriodSelector'
import PageHeader from '../components/PageHeader'

const COLORS = ['#1db88a', '#2de8a0', '#f0c040', '#3b82f6', '#a855f7', '#f97316']

const INSIGHT_STYLES = {
  destacado:  { bg: 'bg-teal/10 border-teal/40',    icon: '🏆', text: 'text-teal' },
  alerta:     { bg: 'bg-amber-500/10 border-amber-500/40', icon: '⚠️', text: 'text-amber-400' },
  comparacion:{ bg: 'bg-blue-500/10 border-blue-500/40',   icon: '📊', text: 'text-blue-400' },
  tendencia:  { bg: 'bg-purple-500/10 border-purple-500/40', icon: '📈', text: 'text-purple-400' },
  info:       { bg: 'bg-gray-500/10 border-gray-500/40',   icon: 'ℹ️', text: 'text-gray-400' },
}

export default function Dashboard() {
  const [year, setYear] = useState(2025)
  const [trimestre, setTrimestre] = useState(2)
  const [datos, setDatos] = useState<Indicadores | null>(null)
  const [insights, setInsights] = useState<Insight[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setLoading(true); setError('')
    Promise.all([
      getIndicadores(year, trimestre),
      getInsights(year, trimestre),
    ])
      .then(([ind, ins]) => { setDatos(ind); setInsights(ins) })
      .catch(() => setError('No se pudo conectar con el servidor. Verifica que el backend esté corriendo.'))
      .finally(() => setLoading(false))
  }, [year, trimestre])

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Vista general del periodo seleccionado"
        actions={<PeriodSelector year={year} trimestre={trimestre} onYearChange={setYear} onTrimestreChange={setTrimestre} />}
      />

      {error && (
        <div className="card border-red-500/40 bg-red-500/10 text-red-400 text-sm">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center h-40">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-teal border-t-transparent" />
        </div>
      )}

      {!loading && datos && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Actividades" value={datos.total_actividades} icon={<Activity size={18} />} color="teal" />
            <StatCard label="Participaciones" value={datos.total_aprendices.toLocaleString()} icon={<Users size={18} />} color="blue" note="Registros de cobertura" />
            <StatCard label="Fichas impactadas" value={datos.total_fichas} icon={<BookOpen size={18} />} color="gold" />
            <StatCard label="Dimensiones activas" value={datos.por_dimension.length} icon={<TrendingUp size={18} />} color="purple" />
          </div>

          {/* Gráficos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Barras por dimensión */}
            <div className="card">
              <h2 className="text-sm font-semibold text-teal-300 mb-4">Actividades por Dimensión</h2>
              {datos.por_dimension.length === 0
                ? <p className="text-gray-500 text-sm text-center py-8">Sin datos para este periodo</p>
                : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={datos.por_dimension} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                      <XAxis dataKey="dimension" tick={{ fill: '#9ca3af', fontSize: 11 }} tickFormatter={v => v.split(' ')[0]} />
                      <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ background: '#1f3045', border: '1px solid #1db88a33', borderRadius: 8 }}
                        labelStyle={{ color: '#2de8a0' }}
                        itemStyle={{ color: '#e2f4ee' }}
                      />
                      <Bar dataKey="actividades" fill="#1db88a" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
            </div>

            {/* Pie participaciones por coordinación */}
            <div className="card">
              <h2 className="text-sm font-semibold text-teal-300 mb-4">Participaciones por Coordinación</h2>
              {datos.por_coordinacion.length === 0
                ? <p className="text-gray-500 text-sm text-center py-8">Sin datos para este periodo</p>
                : (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={datos.por_coordinacion}
                        dataKey="aprendices"
                        nameKey="coordinacion"
                        cx="50%" cy="50%"
                        outerRadius={80}
                        label={({ name, percent }) => `${name.split(' ')[1] ?? name}: ${(percent * 100).toFixed(0)}%`}
                        labelLine={{ stroke: '#9ca3af' }}
                      >
                        {datos.por_coordinacion.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: '#1f3045', border: '1px solid #1db88a33', borderRadius: 8 }}
                        formatter={(v: number) => [v.toLocaleString(), 'Participaciones']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
            </div>
          </div>

          {/* Ranking actividades */}
          {datos.actividades_detalle.length > 0 && (
            <div className="card">
              <h2 className="text-sm font-semibold text-teal-300 mb-4">Ranking de Actividades — Mayor Cobertura</h2>
              <div className="space-y-2">
                {datos.actividades_detalle.slice(0, 6).map((a, i) => (
                  <div key={a.id} className="flex items-center gap-3">
                    <span className={`text-sm font-bold w-6 text-center ${i === 0 ? 'text-gold' : i === 1 ? 'text-gray-300' : i === 2 ? 'text-amber-700' : 'text-gray-500'}`}>
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{a.nombre}</p>
                      <p className="text-xs text-gray-500">{a.dimension} · {a.tipo}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-teal">{a.aprendices.toLocaleString()}</p>
                      <p className="text-xs text-gray-500">participaciones</p>
                    </div>
                    <div className="w-24 h-1.5 bg-surface rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal rounded-full"
                        style={{ width: `${Math.min(100, (a.aprendices / (datos.actividades_detalle[0]?.aprendices || 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SABI Intelligence preview */}
          {insights.length > 0 && (
            <div className="card border-teal/30">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={16} className="text-teal" />
                <h2 className="text-sm font-semibold text-teal-300">SABI Intelligence — Observaciones del Periodo</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {insights.slice(0, 4).map((ins, i) => {
                  const style = INSIGHT_STYLES[ins.tipo] ?? INSIGHT_STYLES.info
                  return (
                    <div key={i} className={`rounded-lg border p-3 ${style.bg}`}>
                      <p className={`text-xs font-semibold uppercase tracking-wide mb-1 ${style.text}`}>
                        {style.icon} {ins.titulo}
                      </p>
                      <p className="text-gray-300 text-xs leading-relaxed">{ins.mensaje}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
