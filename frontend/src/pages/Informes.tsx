import { useState } from 'react'
import { FileText, Download, FileSpreadsheet, Loader2, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { getReporteTrimestral, downloadPDF, downloadExcel } from '../services/api'
import PageHeader from '../components/PageHeader'
import PeriodSelector from '../components/PeriodSelector'
import StatCard from '../components/StatCard'
import { Activity, Users, BookOpen } from 'lucide-react'

const Q_LABEL: Record<number, string> = {
  1: 'Enero – Marzo', 2: 'Abril – Junio', 3: 'Julio – Septiembre', 4: 'Octubre – Diciembre'
}

export default function Informes() {
  const [year, setYear] = useState(2025)
  const [trimestre, setTrimestre] = useState(2)
  const [reporte, setReporte] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState<'pdf' | 'excel' | null>(null)
  const [generated, setGenerated] = useState(false)

  const generar = async () => {
    setLoading(true); setGenerated(false)
    try {
      const r = await getReporteTrimestral(year, trimestre)
      setReporte(r); setGenerated(true)
      if (r.total_actividades === 0) {
        toast('Sin datos para este periodo', { icon: 'ℹ️' })
      } else {
        toast.success('Informe generado')
      }
    } catch { toast.error('Error generando informe') }
    finally { setLoading(false) }
  }

  const handlePDF = async () => {
    setDownloading('pdf')
    try { await downloadPDF(year, trimestre); toast.success('PDF descargado') }
    catch { toast.error('Error generando PDF') }
    finally { setDownloading(null) }
  }

  const handleExcel = async () => {
    setDownloading('excel')
    try { await downloadExcel(year, trimestre); toast.success('Excel descargado') }
    catch { toast.error('Error generando Excel') }
    finally { setDownloading(null) }
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Informes Trimestrales"
        subtitle="Genera y exporta el informe consolidado del periodo"
        actions={<PeriodSelector year={year} trimestre={trimestre} onYearChange={setYear} onTrimestreChange={setTrimestre} />}
      />

      {/* Panel de acción */}
      <div className="card border-teal/40">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-white font-semibold text-lg">
              Informe Q{trimestre} {year}
            </h3>
            <p className="text-gray-400 text-sm">{Q_LABEL[trimestre]}</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <button className="btn-primary" onClick={generar} disabled={loading}>
              {loading ? <><Loader2 size={16} className="animate-spin" /> Generando…</> : <><FileText size={16} /> Generar informe</>}
            </button>
            {generated && reporte?.total_actividades > 0 && (
              <>
                <button className="btn-secondary" onClick={handlePDF} disabled={!!downloading}>
                  {downloading === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                  Descargar PDF
                </button>
                <button className="btn-secondary" onClick={handleExcel} disabled={!!downloading}>
                  {downloading === 'excel' ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
                  Descargar Excel
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Resultado */}
      {generated && reporte && reporte.total_actividades === 0 && (
        <div className="card border-amber-500/30 bg-amber-500/10 flex items-center gap-3">
          <AlertCircle size={18} className="text-amber-400 flex-shrink-0" />
          <p className="text-amber-300 text-sm">No hay registros para Q{trimestre}/{year}. Registra actividades para generar el informe.</p>
        </div>
      )}

      {generated && reporte && reporte.total_actividades > 0 && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard label="Total actividades" value={reporte.total_actividades} icon={<Activity size={18} />} color="teal" />
            <StatCard label="Participaciones" value={reporte.total_aprendices.toLocaleString()} icon={<Users size={18} />} color="blue" note="Registros de cobertura" />
            <StatCard label="Fichas impactadas" value={reporte.total_fichas} icon={<BookOpen size={18} />} color="gold" />
          </div>

          {/* Por dimensión */}
          {reporte.por_dimension.length > 0 && (
            <div className="card">
              <h3 className="text-teal-300 text-sm font-semibold mb-4">Consolidado por Dimensión</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-teal/20 text-gray-400 text-xs uppercase tracking-wide">
                      <th className="text-left pb-2 font-medium">Dimensión</th>
                      <th className="text-right pb-2 font-medium">Actividades</th>
                      <th className="text-right pb-2 font-medium">Participaciones</th>
                      <th className="text-right pb-2 font-medium">Fichas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporte.por_dimension.map((d: any) => (
                      <tr key={d.dimension_id} className="border-b border-teal/10 hover:bg-surface/50">
                        <td className="py-2 text-white">{d.dimension}</td>
                        <td className="py-2 text-right text-teal font-semibold">{d.actividades}</td>
                        <td className="py-2 text-right text-blue-400 font-semibold">{d.aprendices.toLocaleString()}</td>
                        <td className="py-2 text-right text-gold">{d.fichas}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Por coordinación */}
          {reporte.por_coordinacion.length > 0 && (
            <div className="card">
              <h3 className="text-teal-300 text-sm font-semibold mb-4">Cobertura por Coordinación</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reporte.por_coordinacion.map((c: any) => (
                  <div key={c.coordinacion_id} className="bg-surface rounded-lg p-3 border border-teal/15">
                    <p className="text-white font-medium text-sm">{c.coordinacion}</p>
                    <div className="flex gap-4 mt-1">
                      <span className="text-xs text-gray-400">{c.aprendices.toLocaleString()} <span className="text-teal">participaciones</span></span>
                      <span className="text-xs text-gray-400">{c.fichas} <span className="text-gold">fichas</span></span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actividades */}
          {reporte.actividades.length > 0 && (
            <div className="card">
              <h3 className="text-teal-300 text-sm font-semibold mb-4">Actividades del Periodo</h3>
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
                    {reporte.actividades.map((a: any) => (
                      <tr key={a.id} className="border-b border-teal/10 hover:bg-surface/50">
                        <td className="py-2 text-white">{a.nombre}</td>
                        <td className="py-2"><span className="badge bg-teal/10 text-teal border border-teal/20">{a.dimension}</span></td>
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
          )}

          <p className="text-xs text-gray-600 text-center">
            Generado el {new Date(reporte.generado_en).toLocaleString('es-CO')} · SABI — Sistema Automatizado de Bienestar e Informes
          </p>
        </>
      )}
    </div>
  )
}
