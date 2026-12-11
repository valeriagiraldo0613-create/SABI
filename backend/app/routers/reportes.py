from datetime import datetime
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response, JSONResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import ReporteTrimestralOut
from ..services.indicadores import calcular_indicadores
from ..services.reportes import generar_pdf, generar_excel

router = APIRouter(prefix="/reportes", tags=["Reportes"])

TRIMESTRE_LABELS = {1: "Enero–Marzo", 2: "Abril–Junio", 3: "Julio–Septiembre", 4: "Octubre–Diciembre"}


@router.get("/trimestral", response_model=ReporteTrimestralOut)
def reporte_trimestral(
    year: int = Query(..., ge=2020, le=2100),
    trimestre: int = Query(..., ge=1, le=4),
    db: Session = Depends(get_db),
):
    datos = calcular_indicadores(db, year, trimestre)
    return {
        **datos,
        "periodo_label": f"Q{trimestre} {year} ({TRIMESTRE_LABELS[trimestre]})",
        "generado_en": datetime.now(),
    }


@router.get("/exportar/pdf")
def exportar_pdf(
    year: int = Query(..., ge=2020, le=2100),
    trimestre: int = Query(..., ge=1, le=4),
    db: Session = Depends(get_db),
):
    pdf_bytes = generar_pdf(db, year, trimestre)
    filename = f"SABI_Informe_Q{trimestre}_{year}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/exportar/excel")
def exportar_excel(
    year: int = Query(..., ge=2020, le=2100),
    trimestre: int = Query(..., ge=1, le=4),
    db: Session = Depends(get_db),
):
    excel_bytes = generar_excel(db, year, trimestre)
    filename = f"SABI_Informe_Q{trimestre}_{year}.xlsx"
    return Response(
        content=excel_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
