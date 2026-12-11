"""Rutas para coordinaciones y programas (catálogos de apoyo)."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from ..database import get_db
from ..models import Coordinacion, Programa
from ..schemas import CoordinacionCreate, CoordinacionOut, ProgramaCreate, ProgramaOut

router = APIRouter(tags=["Catálogos"])


# ── Coordinaciones ─────────────────────────────────────────
@router.get("/coordinaciones", response_model=list[CoordinacionOut])
def listar_coordinaciones(solo_activas: bool = False, db: Session = Depends(get_db)):
    q = db.query(Coordinacion)
    if solo_activas:
        q = q.filter(Coordinacion.activa == True)
    return q.order_by(Coordinacion.nombre).all()


@router.post("/coordinaciones", response_model=CoordinacionOut, status_code=201)
def crear_coordinacion(data: CoordinacionCreate, db: Session = Depends(get_db)):
    obj = Coordinacion(**data.model_dump())
    db.add(obj)
    try:
        db.commit()
        db.refresh(obj)
    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Ya existe una coordinación con ese nombre.")
    return obj


# ── Programas (sin filtro por coordinación, BD real no tiene ese campo) ──
@router.get("/programas", response_model=list[ProgramaOut])
def listar_programas(db: Session = Depends(get_db)):
    return db.query(Programa).filter(Programa.activo == True).order_by(Programa.nombre).all()


@router.post("/programas", response_model=ProgramaOut, status_code=201)
def crear_programa(data: ProgramaCreate, db: Session = Depends(get_db)):
    obj = Programa(**data.model_dump())
    db.add(obj)
    try:
        db.commit()
        db.refresh(obj)
    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Ya existe un programa con ese nombre.")
    return obj
