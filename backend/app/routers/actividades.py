from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import extract

from ..database import get_db
from ..models import Actividad, Cobertura, Dimension
from ..schemas import ActividadCreate, ActividadOut, ActividadUpdate, CoberturaCreate, CoberturaOut

router = APIRouter(prefix="/actividades", tags=["Actividades"])


@router.get("", response_model=list[ActividadOut])
def listar_actividades(
    year: Optional[int] = None,
    trimestre: Optional[int] = Query(None, ge=1, le=4),
    dimension_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Actividad).options(joinedload(Actividad.dimension))
    if year:
        q = q.filter(extract("year", Actividad.fecha) == year)
    if trimestre:
        meses = {1: (1, 3), 2: (4, 6), 3: (7, 9), 4: (10, 12)}
        m_ini, m_fin = meses[trimestre]
        q = q.filter(
            extract("month", Actividad.fecha) >= m_ini,
            extract("month", Actividad.fecha) <= m_fin,
        )
    if dimension_id:
        q = q.filter(Actividad.dimension_id == dimension_id)
    return q.order_by(Actividad.fecha.desc()).all()


@router.post("", response_model=ActividadOut, status_code=status.HTTP_201_CREATED)
def crear_actividad(data: ActividadCreate, db: Session = Depends(get_db)):
    dim = db.query(Dimension).filter(Dimension.id == data.dimension_id, Dimension.activa == True).first()
    if not dim:
        raise HTTPException(400, "La dimensión no existe o está inactiva.")
    act = Actividad(**data.model_dump())
    db.add(act)
    db.commit()
    db.refresh(act)
    return act


@router.get("/{id}", response_model=ActividadOut)
def obtener_actividad(id: int, db: Session = Depends(get_db)):
    act = db.query(Actividad).options(joinedload(Actividad.dimension)).filter(Actividad.id == id).first()
    if not act:
        raise HTTPException(404, "Actividad no encontrada.")
    return act


@router.put("/{id}", response_model=ActividadOut)
def actualizar_actividad(id: int, data: ActividadUpdate, db: Session = Depends(get_db)):
    act = db.query(Actividad).filter(Actividad.id == id).first()
    if not act:
        raise HTTPException(404, "Actividad no encontrada.")
    updates = data.model_dump(exclude_unset=True)
    if "dimension_id" in updates:
        dim = db.query(Dimension).filter(Dimension.id == updates["dimension_id"], Dimension.activa == True).first()
        if not dim:
            raise HTTPException(400, "La dimensión no existe o está inactiva.")
    for field, value in updates.items():
        setattr(act, field, value)
    db.commit()
    db.refresh(act)
    return act


# ── Coberturas de una actividad ────────────────────────────
@router.post("/{id}/coberturas", response_model=CoberturaOut, status_code=201)
def registrar_cobertura(id: int, data: CoberturaCreate, db: Session = Depends(get_db)):
    act = db.query(Actividad).filter(Actividad.id == id).first()
    if not act:
        raise HTTPException(404, "Actividad no encontrada.")
    cob = Cobertura(actividad_id=id, **data.model_dump())
    db.add(cob)
    db.commit()
    db.refresh(cob)
    return cob


@router.get("/{id}/coberturas", response_model=list[CoberturaOut])
def listar_coberturas(id: int, db: Session = Depends(get_db)):
    act = db.query(Actividad).filter(Actividad.id == id).first()
    if not act:
        raise HTTPException(404, "Actividad no encontrada.")
    return act.coberturas
