from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from ..database import get_db
from ..models import Dimension
from ..schemas import DimensionCreate, DimensionOut, DimensionUpdate

router = APIRouter(prefix="/dimensiones", tags=["Dimensiones"])


@router.get("", response_model=list[DimensionOut])
def listar_dimensiones(solo_activas: bool = False, db: Session = Depends(get_db)):
    q = db.query(Dimension)
    if solo_activas:
        q = q.filter(Dimension.activa == True)
    return q.order_by(Dimension.nombre).all()


@router.post("", response_model=DimensionOut, status_code=status.HTTP_201_CREATED)
def crear_dimension(data: DimensionCreate, db: Session = Depends(get_db)):
    dim = Dimension(**data.model_dump())
    db.add(dim)
    try:
        db.commit()
        db.refresh(dim)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Ya existe una dimensión con ese nombre.")
    return dim


@router.get("/{id}", response_model=DimensionOut)
def obtener_dimension(id: int, db: Session = Depends(get_db)):
    dim = db.query(Dimension).filter(Dimension.id == id).first()
    if not dim:
        raise HTTPException(status_code=404, detail="Dimensión no encontrada.")
    return dim


@router.put("/{id}", response_model=DimensionOut)
def actualizar_dimension(id: int, data: DimensionUpdate, db: Session = Depends(get_db)):
    dim = db.query(Dimension).filter(Dimension.id == id).first()
    if not dim:
        raise HTTPException(status_code=404, detail="Dimensión no encontrada.")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(dim, field, value)
    try:
        db.commit()
        db.refresh(dim)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Ya existe una dimensión con ese nombre.")
    return dim
