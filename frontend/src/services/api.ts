import axios from 'axios'

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
})

// ── Types ──────────────────────────────────────────────────
export interface Dimension {
  id: number; nombre: string; descripcion: string | null; activa: boolean; creado_en: string
}
export interface Coordinacion {
  id: number; nombre: string; activa: boolean
}
export interface Programa {
  id: number; nombre: string; activo: boolean; coordinacion_id: number | null
}
export interface Actividad {
  id: number; nombre: string; objetivo: string; tipo: string
  fecha: string; dimension_id: number; dimension: Dimension; creado_en: string
}
export interface Cobertura {
  id: number; actividad_id: number
  aprendices_impactados: number; fichas_impactadas: number
  coordinacion_id: number; programa_id: number | null
  coordinacion: Coordinacion; programa: Programa | null; creado_en: string
}
export interface Indicadores {
  year: number; trimestre: number
  total_actividades: number; total_aprendices: number; total_fichas: number
  por_dimension: Array<{ dimension_id: number; dimension: string; actividades: number; aprendices: number; fichas: number }>
  por_coordinacion: Array<{ coordinacion_id: number; coordinacion: string; actividades: number; aprendices: number; fichas: number }>
  actividades_detalle: Array<{ id: number; nombre: string; tipo: string; fecha: string; dimension: string; aprendices: number; fichas: number; registros_cobertura: number }>
}
export interface Insight {
  tipo: 'destacado' | 'alerta' | 'comparacion' | 'tendencia' | 'info'
  titulo: string; mensaje: string; dato_fuente: string | null
}

// ── Dimensiones ────────────────────────────────────────────
export const getDimensiones = (soloActivas?: boolean) =>
  api.get<Dimension[]>('/dimensiones', { params: soloActivas ? { solo_activas: true } : {} }).then(r => r.data)
export const createDimension = (data: Partial<Dimension>) =>
  api.post<Dimension>('/dimensiones', data).then(r => r.data)
export const updateDimension = (id: number, data: Partial<Dimension>) =>
  api.put<Dimension>(`/dimensiones/${id}`, data).then(r => r.data)

// ── Coordinaciones ─────────────────────────────────────────
export const getCoordinaciones = () =>
  api.get<Coordinacion[]>('/coordinaciones').then(r => r.data)

// ── Programas ──────────────────────────────────────────────
export const getProgramas = () =>
  api.get<Programa[]>('/programas').then(r => r.data)

// ── Actividades ────────────────────────────────────────────
export const getActividades = (params?: { year?: number; trimestre?: number; dimension_id?: number }) =>
  api.get<Actividad[]>('/actividades', { params }).then(r => r.data)
export const createActividad = (data: Partial<Actividad>) =>
  api.post<Actividad>('/actividades', data).then(r => r.data)
export const updateActividad = (id: number, data: Partial<Actividad>) =>
  api.put<Actividad>(`/actividades/${id}`, data).then(r => r.data)
export const getCoberturas = (actividadId: number) =>
  api.get<Cobertura[]>(`/actividades/${actividadId}/coberturas`).then(r => r.data)
export const createCobertura = (actividadId: number, data: Partial<Cobertura>) =>
  api.post<Cobertura>(`/actividades/${actividadId}/coberturas`, data).then(r => r.data)

// ── Indicadores ────────────────────────────────────────────
export const getIndicadores = (year: number, trimestre: number, dimension_id?: number, coordinacion_id?: number) =>
  api.get<Indicadores>('/indicadores', { params: { year, trimestre, dimension_id, coordinacion_id } }).then(r => r.data)

// ── Reportes ───────────────────────────────────────────────
export const getReporteTrimestral = (year: number, trimestre: number) =>
  api.get('/reportes/trimestral', { params: { year, trimestre } }).then(r => r.data)

export const downloadPDF = async (year: number, trimestre: number) => {
  const res = await api.get('/reportes/exportar/pdf', { params: { year, trimestre }, responseType: 'blob' })
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a'); a.href = url
  a.download = `SABI_Informe_Q${trimestre}_${year}.pdf`; a.click()
  URL.revokeObjectURL(url)
}

export const downloadExcel = async (year: number, trimestre: number) => {
  const res = await api.get('/reportes/exportar/excel', { params: { year, trimestre }, responseType: 'blob' })
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a'); a.href = url
  a.download = `SABI_Informe_Q${trimestre}_${year}.xlsx`; a.click()
  URL.revokeObjectURL(url)
}

// ── SABI Intelligence ──────────────────────────────────────
export const getInsights = (year: number, trimestre: number, dimension_id?: number, coordinacion_id?: number) =>
  api.get<Insight[]>('/intelligence/insights', { params: { year, trimestre, dimension_id, coordinacion_id } }).then(r => r.data)
