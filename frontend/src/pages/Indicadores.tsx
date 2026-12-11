import { useEffect, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, Legend
} from 'recharts'
import { getIndicadores, getDimensiones, getCoordinaciones, type Indicadores, type Dimension, type Coordinacion } from '../services/api'
import PageHeader from '../components/PageHeader'
import PeriodSelector from '../components/PeriodSelector'
import StatCard from '../components/StatCard'
import { Activity, Users, BookOpen, TrendingUp } from 'lucide-react'

export default function Indicadores() {
  const [year, setYear] = useState(2025)
  const [trimestre, setTrimestre] = useState(2)
  const [dimId, setDimId] = useState<number | undefined>()
  const [coordId, setCoordId] = useState<number | undefined>()
  const [datos, setDatos] = useState<Indicadores | null>(null)
  const [dimensiones, setDimensiones] = useState<Dimension[]>([])
  const [coordinaciones, setCoordinaciones] = useState<Coordinacion[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getDimensiones(), getCoordinaciones()]).then(([d, c]) => {
      setDimensiones(d); setCoordinaciones(c)
    })
  }, [])

  useEffect(() => {
    setLoading(true)
    getIndicadores(year, trimestre, dimId, coordId)
      .then(setDatos)
      .finally(() => setLoading(false))
  }, [year, trimestre, dimId, coordId])

  const sinDatos = !loading && datos && datos.total_actividades === 0

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Indicadores de Gestión"
        subtitle="Resultados por periodo, dimensión y coordinación"
        actions={<PeriodSelector year={year} trimestre={trimestre} onYearChange={setYear} onTrimestreChange={setTrimestre} />}
      />

      {/* Filtros */}
      <div className="card flex flex-wrap gap-4 items-end">
        <div>
          <label className="label">Filtrar por dimensión</label>
          <select className="input-field w-52" value={dimId ?? ''} onChange={e => setDimId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Todas las dimensiones</option>
            {dimensiones.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Filtrar por coordinación</label>
          <select className="input-field w-52" value={coordId ?? ''} onChange={e => setCoordId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Todas las coordinaciones</option>
            {coordinaciones.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
        {(dimId || coordId) && (
          <button className="btn-secondary text-sm py-2" onClick={() => { setDimId(undefined); setCoordId(undefined) }}>
            Limpiar filtros
          </button>
        )}
      </div>

      {loading && <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-10 w-10 border-2 border-teal border-t-transparent" /></div>}

      {sinDatos && (
        <div className="card text-center py-12 text-gray-500">
          <TrendingUp size={36} className="mx-auto mb-3 text-gray-600" />
          <p>No hay datos para los filtros seleccionados.</p>
        </div>
      )}

      {!loading && datos && datos.total_actividades > 0 && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Actividades" value={datos.total_actividades} icon={<Activity size={18} />} color="teal" />
            <StatCard label="Participaciones" value={datos.total_aprendices.toLocaleString()} icon={<Users size={18} />} color="blue" note="Registros de cobertura" />
            <StatCard label="Fichas" value={datos.total_fichas} icon={<BookOpen size={18} />} color="gold" />
            <StatCard label="Dimensiones" value={datos.por_dimension.length} icon={<TrendingUp size={18} />} color="purple" />
          </div>

          {/* Gráficos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card">
              <h3 className="text-teal-300 text-sm font-semibold mb-4">Actividades y Participaciones por Dimensión</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={datos.por_dimension}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a2a3a" />
                  <XAxis dataKey="dimension" tick={{ fill: '#9ca3af', fontSize: 10 }} tickFormatter={v => v.split(' ')[0]} />
                  <YAxis yAxisId="left" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: '#1f3045', border: '1px solid #1db88a33', borderRadius: 8 }} />
                  <Legend wrapperStyle={{ color: '#9ca3af', fontSize: 11 }} />
                  <Bar yAxisId="left" dataKey="actividades" name="Actividades" fill="#1db88a" radius={[3,3,0,0]} />
                  <Bar yAxisId="right" dataKey="aprendices" name="Participaciones" fill="#f0c040" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <h3 className="text-teal-300 text-sm font-semibold mb-4">Cobertura por Coordinación</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={datos.por_coordinacion} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a2a3a" />
                  <XAxis type="number" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <YAxis type="category" dataKey="coordinacion" width={110} tick={{ fill: '#9ca3af', fontSize: 10 }} tickFormatter={v => v.replace('Coordinación ', 'Coord. ')} />
                  <Tooltip contentStyle={{ background: '#1f3045', border: '1px solid #1db88a33', borderRadius: 8 }} />
                  <Legend wrapperStyle={{ color: '#9ca3af', fontSize: 11 }} />
                  <Bar dataKey="aprendices" name="Participaciones" fill="#3b82f6" radius={[0,3,3,0]} />
                  <Bar dataKey="fichas" name="Fichas" fill="#a855f7" radius={[0,3,3,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabla detalle */}
          <div className="card">
            <h3 className="text-teal-300 text-sm font-semibold mb-4">Detalle de Actividades</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-teal/20 text-gray-400 text-xs uppercase tracking-wide">
                    <th className="text-left pb-2 font-medium">Actividad</th>
                    <th className="text-left pb-2 font-medium">Dimensión</th>
                    <th className="text-left pb-2 font-medium">Tipo</th>
                    <th className="text-left pb-2 font-medium">Fecha</th>
                    <th className="text-right pb-2 font-medium">Participaciones</th>
                    <th className="text-right pb-2 font-medium">Fichas</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.actividades_detalle.map(a => (
                    <tr key={a.id} className="border-b border-teal/10 hover:bg-surface/50">
                      <td className="py-2 text-white font-medium">{a.nombre}</td>
                      <td className="py-2 text-gray-400">
                        <span className="badge bg-teal/10 text-teal border border-teal/20">{a.dimension}</span>
                      </td>
                      <td className="py-2 text-gray-400">{a.tipo}</td>
                      <td className="py-2 text-gray-400">{a.fecha}</td>
                      <td className="py-2 text-right text-teal font-semibold">{a.aprendices.toLocaleString()}</td>
                      <td className="py-2 text-right text-gold">{a.fichas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
