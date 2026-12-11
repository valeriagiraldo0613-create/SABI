"""
Servicio de cálculo de indicadores.
Todas las consultas respetan los filtros year/trimestre/dimensión/coordinación.
"""
from datetime import date
from typing import Optional
from sqlalchemy import func, extract
from sqlalchemy.orm import Session

from ..models import Actividad, Cobertura, Coordinacion, Dimension


def _trimestre_a_meses(trimestre: int) -> tuple[int, int]:
    meses = {1: (1, 3), 2: (4, 6), 3: (7, 9), 4: (10, 12)}
    return meses[trimestre]


def calcular_indicadores(
    db: Session,
    year: int,
    trimestre: int,
    dimension_id: Optional[int] = None,
    coordinacion_id: Optional[int] = None,
) -> dict:
    mes_ini, mes_fin = _trimestre_a_meses(trimestre)

    # Actividades del periodo
    q_act = (
        db.query(Actividad)
        .filter(
            extract("year", Actividad.fecha) == year,
            extract("month", Actividad.fecha) >= mes_ini,
            extract("month", Actividad.fecha) <= mes_fin,
        )
    )
    if dimension_id:
        q_act = q_act.filter(Actividad.dimension_id == dimension_id)

    actividades = q_act.all()
    ids_actividades = [a.id for a in actividades]

    if not ids_actividades:
        return _vacio(year, trimestre)

    # Coberturas del periodo
    q_cob = db.query(Cobertura).filter(Cobertura.actividad_id.in_(ids_actividades))
    if coordinacion_id:
        q_cob = q_cob.filter(Cobertura.coordinacion_id == coordinacion_id)
    coberturas = q_cob.all()

    total_aprendices = sum(c.aprendices_impactados for c in coberturas)
    total_fichas = sum(c.fichas_impactadas for c in coberturas)

    # Por dimensión
    dim_map: dict[int, dict] = {}
    for a in actividades:
        did = a.dimension_id
        if did not in dim_map:
            dim_map[did] = {
                "dimension_id": did,
                "dimension": a.dimension.nombre,
                "actividades": 0,
                "aprendices": 0,
                "fichas": 0,
            }
        dim_map[did]["actividades"] += 1
        for c in a.coberturas:
            if coordinacion_id and c.coordinacion_id != coordinacion_id:
                continue
            dim_map[did]["aprendices"] += c.aprendices_impactados
            dim_map[did]["fichas"] += c.fichas_impactadas

    # Por coordinación
    coord_map: dict[int, dict] = {}
    for c in coberturas:
        cid = c.coordinacion_id
        if cid not in coord_map:
            coord_map[cid] = {
                "coordinacion_id": cid,
                "coordinacion": c.coordinacion.nombre,
                "actividades": 0,
                "aprendices": 0,
                "fichas": 0,
            }
        coord_map[cid]["aprendices"] += c.aprendices_impactados
        coord_map[cid]["fichas"] += c.fichas_impactadas

    # contar actividades por coordinación (vía coberturas)
    for c in coberturas:
        coord_map[c.coordinacion_id]["actividades"] += 1

    # Detalle actividades
    actividades_detalle = []
    for a in actividades:
        cobs_a = [c for c in coberturas if c.actividad_id == a.id]
        actividades_detalle.append({
            "id": a.id,
            "nombre": a.nombre,
            "tipo": a.tipo,
            "fecha": str(a.fecha),
            "dimension": a.dimension.nombre,
            "aprendices": sum(c.aprendices_impactados for c in cobs_a),
            "fichas": sum(c.fichas_impactadas for c in cobs_a),
            "registros_cobertura": len(cobs_a),
        })
    actividades_detalle.sort(key=lambda x: x["aprendices"], reverse=True)

    return {
        "year": year,
        "trimestre": trimestre,
        "total_actividades": len(actividades),
        "total_aprendices": total_aprendices,
        "total_fichas": total_fichas,
        "por_dimension": sorted(dim_map.values(), key=lambda x: x["actividades"], reverse=True),
        "por_coordinacion": sorted(coord_map.values(), key=lambda x: x["aprendices"], reverse=True),
        "actividades_detalle": actividades_detalle,
    }


def _vacio(year: int, trimestre: int) -> dict:
    return {
        "year": year,
        "trimestre": trimestre,
        "total_actividades": 0,
        "total_aprendices": 0,
        "total_fichas": 0,
        "por_dimension": [],
        "por_coordinacion": [],
        "actividades_detalle": [],
    }
