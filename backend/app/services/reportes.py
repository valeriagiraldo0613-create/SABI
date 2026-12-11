"""
Generación de reportes PDF y Excel.
"""
from datetime import datetime
from io import BytesIO
from typing import Optional

from sqlalchemy.orm import Session

from .indicadores import calcular_indicadores

TRIMESTRE_LABELS = {1: "Enero–Marzo", 2: "Abril–Junio", 3: "Julio–Septiembre", 4: "Octubre–Diciembre"}


def _datos_reporte(db: Session, year: int, trimestre: int) -> dict:
    datos = calcular_indicadores(db, year, trimestre)
    datos["periodo_label"] = f"Q{trimestre} {year} ({TRIMESTRE_LABELS[trimestre]})"
    datos["generado_en"] = datetime.now()
    return datos


def generar_pdf(db: Session, year: int, trimestre: int) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import cm
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable

    datos = _datos_reporte(db, year, trimestre)
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm)

    # Colores SABI
    TEAL = colors.HexColor("#1db88a")
    DARK = colors.HexColor("#0d1b2a")
    LIGHT = colors.HexColor("#e8f5f0")

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("title", parent=styles["Title"], textColor=DARK, fontSize=20, spaceAfter=4)
    sub_style = ParagraphStyle("sub", parent=styles["Normal"], textColor=TEAL, fontSize=12, spaceAfter=2)
    normal = styles["Normal"]

    story = []

    # Encabezado
    story.append(Paragraph("SABI — Informe Trimestral de Bienestar al Aprendiz", title_style))
    story.append(Paragraph(f"Periodo: {datos['periodo_label']}", sub_style))
    story.append(Paragraph(f"Generado el: {datos['generado_en'].strftime('%d/%m/%Y %H:%M')}", normal))
    story.append(HRFlowable(width="100%", thickness=2, color=TEAL, spaceAfter=12))

    # Resumen ejecutivo
    story.append(Paragraph("Resumen Ejecutivo", sub_style))
    resumen_data = [
        ["Indicador", "Valor"],
        ["Total de actividades", str(datos["total_actividades"])],
        ["Total participaciones de aprendices", str(datos["total_aprendices"])],
        ["Total fichas impactadas", str(datos["total_fichas"])],
        ["Dimensiones con actividad", str(len(datos["por_dimension"]))],
        ["Coordinaciones con cobertura", str(len(datos["por_coordinacion"]))],
    ]
    t = Table(resumen_data, colWidths=[10*cm, 5*cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), TEAL),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("BACKGROUND", (0, 1), (-1, -1), LIGHT),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("ALIGN", (1, 0), (1, -1), "CENTER"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t)
    story.append(Spacer(1, 0.5*cm))

    # Por dimensión
    if datos["por_dimension"]:
        story.append(Paragraph("Actividades por Dimensión", sub_style))
        dim_data = [["Dimensión", "Actividades", "Participaciones", "Fichas"]]
        for d in datos["por_dimension"]:
            dim_data.append([d["dimension"], str(d["actividades"]), str(d["aprendices"]), str(d["fichas"])])
        t2 = Table(dim_data, colWidths=[7*cm, 3*cm, 4*cm, 3*cm])
        t2.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), DARK),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t2)
        story.append(Spacer(1, 0.5*cm))

    # Por coordinación
    if datos["por_coordinacion"]:
        story.append(Paragraph("Cobertura por Coordinación", sub_style))
        coord_data = [["Coordinación", "Participaciones", "Fichas"]]
        for c in datos["por_coordinacion"]:
            coord_data.append([c["coordinacion"], str(c["aprendices"]), str(c["fichas"])])
        t3 = Table(coord_data, colWidths=[8*cm, 4*cm, 4*cm])
        t3.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), DARK),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t3)
        story.append(Spacer(1, 0.5*cm))

    # Detalle actividades
    if datos["actividades_detalle"]:
        story.append(Paragraph("Detalle de Actividades", sub_style))
        act_data = [["Actividad", "Tipo", "Dimensión", "Participaciones", "Fichas"]]
        for a in datos["actividades_detalle"]:
            act_data.append([
                a["nombre"][:40], a["tipo"], a["dimension"],
                str(a["aprendices"]), str(a["fichas"])
            ])
        t4 = Table(act_data, colWidths=[6.5*cm, 2.5*cm, 3.5*cm, 3*cm, 2*cm])
        t4.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), TEAL),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("ALIGN", (3, 0), (-1, -1), "CENTER"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("PADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(t4)

    # Nota al pie
    story.append(Spacer(1, 1*cm))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.grey))
    story.append(Paragraph(
        "Nota: Las participaciones de aprendices representan registros de cobertura agregados. "
        "Un mismo aprendiz puede aparecer en múltiples actividades. SABI — Sistema Automatizado de Bienestar e Informes.",
        ParagraphStyle("nota", parent=styles["Normal"], fontSize=7, textColor=colors.grey)
    ))

    doc.build(story)
    return buf.getvalue()


def generar_excel(db: Session, year: int, trimestre: int) -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

    datos = _datos_reporte(db, year, trimestre)
    wb = Workbook()

    TEAL_HEX = "1DB88A"
    DARK_HEX = "0D1B2A"
    LIGHT_HEX = "E8F5F0"

    def style_header(cell, bg=DARK_HEX):
        cell.font = Font(bold=True, color="FFFFFF", size=11)
        cell.fill = PatternFill("solid", fgColor=bg)
        cell.alignment = Alignment(horizontal="center", vertical="center")

    # ── Hoja Resumen ──
    ws = wb.active
    ws.title = "Resumen"
    ws.append(["SABI — Informe Trimestral de Bienestar al Aprendiz"])
    ws.append([f"Periodo: {datos['periodo_label']}"])
    ws.append([f"Generado: {datos['generado_en'].strftime('%d/%m/%Y %H:%M')}"])
    ws.append([])
    ws.append(["Indicador", "Valor"])
    for row in ws.iter_rows(min_row=5, max_row=5):
        for cell in row:
            style_header(cell, TEAL_HEX)
    ws.append(["Total actividades", datos["total_actividades"]])
    ws.append(["Total participaciones aprendices", datos["total_aprendices"]])
    ws.append(["Total fichas impactadas", datos["total_fichas"]])
    ws.append(["Dimensiones con actividad", len(datos["por_dimension"])])
    ws.append(["Coordinaciones con cobertura", len(datos["por_coordinacion"])])
    ws.column_dimensions["A"].width = 38
    ws.column_dimensions["B"].width = 15

    # ── Hoja Dimensiones ──
    ws2 = wb.create_sheet("Por Dimensión")
    ws2.append(["Dimensión", "Actividades", "Participaciones Aprendices", "Fichas Impactadas"])
    for cell in ws2[1]:
        style_header(cell)
    for d in datos["por_dimension"]:
        ws2.append([d["dimension"], d["actividades"], d["aprendices"], d["fichas"]])
    for col in ["A", "B", "C", "D"]:
        ws2.column_dimensions[col].width = 28

    # ── Hoja Coordinaciones ──
    ws3 = wb.create_sheet("Por Coordinación")
    ws3.append(["Coordinación", "Participaciones Aprendices", "Fichas Impactadas"])
    for cell in ws3[1]:
        style_header(cell, TEAL_HEX)
    for c in datos["por_coordinacion"]:
        ws3.append([c["coordinacion"], c["aprendices"], c["fichas"]])
    for col in ["A", "B", "C"]:
        ws3.column_dimensions[col].width = 30

    # ── Hoja Actividades ──
    ws4 = wb.create_sheet("Actividades")
    ws4.append(["Actividad", "Tipo", "Fecha", "Dimensión", "Participaciones", "Fichas", "Registros Cobertura"])
    for cell in ws4[1]:
        style_header(cell, DARK_HEX)
    for a in datos["actividades_detalle"]:
        ws4.append([a["nombre"], a["tipo"], a["fecha"], a["dimension"], a["aprendices"], a["fichas"], a["registros_cobertura"]])
    ws4.column_dimensions["A"].width = 40
    ws4.column_dimensions["B"].width = 14
    ws4.column_dimensions["C"].width = 12
    ws4.column_dimensions["D"].width = 20
    ws4.column_dimensions["E"].width = 18
    ws4.column_dimensions["F"].width = 10
    ws4.column_dimensions["G"].width = 22

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()
