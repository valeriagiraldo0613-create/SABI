from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator


# ── Dimension ──────────────────────────────────────────────
class DimensionBase(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=100)
    descripcion: Optional[str] = None
    activa: bool = True


class DimensionCreate(DimensionBase):
    pass


class DimensionUpdate(BaseModel):
    nombre: Optional[str] = Field(None, min_length=1, max_length=100)
    descripcion: Optional[str] = None
    activa: Optional[bool] = None


class DimensionOut(DimensionBase):
    id: int

    model_config = {"from_attributes": True}


# ── Coordinacion ───────────────────────────────────────────
class CoordinacionBase(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=150)
    activa: bool = True


class CoordinacionCreate(CoordinacionBase):
    pass


class CoordinacionOut(CoordinacionBase):
    id: int

    model_config = {"from_attributes": True}


# ── Programa ───────────────────────────────────────────────
class ProgramaBase(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=150)
    activo: bool = True


class ProgramaCreate(ProgramaBase):
    pass


class ProgramaOut(ProgramaBase):
    id: int

    model_config = {"from_attributes": True}


# ── Actividad ──────────────────────────────────────────────
class ActividadBase(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=150)
    objetivo: str = Field(..., min_length=1)
    fecha: date
    tipo: str = Field(..., min_length=1, max_length=100)
    dimension_id: int


class ActividadCreate(ActividadBase):
    pass


class ActividadUpdate(BaseModel):
    nombre: Optional[str] = Field(None, min_length=1, max_length=150)
    objetivo: Optional[str] = None
    fecha: Optional[date] = None
    tipo: Optional[str] = Field(None, min_length=1, max_length=100)
    dimension_id: Optional[int] = None


class ActividadOut(ActividadBase):
    id: int
    dimension: DimensionOut

    model_config = {"from_attributes": True}


# ── Cobertura ──────────────────────────────────────────────
class CoberturaBase(BaseModel):
    aprendices_impactados: int = Field(..., ge=0)
    fichas_impactadas: int = Field(..., ge=0)
    coordinacion_id: int
    programa_id: int  # obligatorio según BD real


class CoberturaCreate(CoberturaBase):
    pass


class CoberturaOut(CoberturaBase):
    id: int
    actividad_id: int
    coordinacion: CoordinacionOut
    programa: ProgramaOut

    model_config = {"from_attributes": True}


# ── Indicadores ────────────────────────────────────────────
class IndicadoresOut(BaseModel):
    year: int
    trimestre: int
    total_actividades: int
    total_aprendices: int
    total_fichas: int
    por_dimension: list[dict]
    por_coordinacion: list[dict]
    actividades_detalle: list[dict]


# ── Reporte Trimestral ─────────────────────────────────────
class ReporteTrimestralOut(BaseModel):
    year: int
    trimestre: int
    periodo_label: str
    total_actividades: int
    total_aprendices: int
    total_fichas: int
    por_dimension: list[dict]
    por_coordinacion: list[dict]
    actividades: list[dict]
    generado_en: datetime


# ── Insight (SABI Intelligence) ────────────────────────────
class InsightOut(BaseModel):
    tipo: str          # "destacado" | "alerta" | "comparacion" | "tendencia" | "info"
    titulo: str
    mensaje: str
    dato_fuente: Optional[str] = None
