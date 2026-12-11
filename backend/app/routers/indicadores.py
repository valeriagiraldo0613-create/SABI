from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import IndicadoresOut
from ..services.indicadores import calcular_indicadores

router = APIRouter(prefix="/indicadores", tags=["Indicadores"])


@router.get("", response_model=IndicadoresOut)
def consultar_indicadores(
    year: int = Query(..., ge=2020, le=2100),
    trimestre: int = Query(..., ge=1, le=4),
    dimension_id: Optional[int] = None,
    coordinacion_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    return calcular_indicadores(db, year, trimestre, dimension_id, coordinacion_id)
