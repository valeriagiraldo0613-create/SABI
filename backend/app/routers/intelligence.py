from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import InsightOut
from ..services.intelligence import generar_insights

router = APIRouter(prefix="/intelligence", tags=["SABI Intelligence"])


@router.get("/insights", response_model=list[InsightOut])
def consultar_insights(
    year: int = Query(..., ge=2020, le=2100),
    trimestre: int = Query(..., ge=1, le=4),
    dimension_id: Optional[int] = None,
    coordinacion_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """
    Motor de observaciones automáticas SABI Intelligence.
    Reglas determinísticas sobre datos reales. Sin IA externa.
    """
    return generar_insights(db, year, trimestre, dimension_id, coordinacion_id)
