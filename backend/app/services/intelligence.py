"""
SABI Intelligence — motor determinístico de observaciones.
Sin IA externa. Reglas transparentes sobre los datos reales.
Cada insight expone su dato_fuente para que sea verificable.
"""
from typing import Optional
from sqlalchemy.orm import Session

from .indicadores import calcular_indicadores, _trimestre_a_meses
from ..models import Actividad, Dimension
from sqlalchemy import extract


def generar_insights(
    db: Session,
    year: int,
    trimestre: int,
    dimension_id: Optional[int] = None,
    coordinacion_id: Optional[int] = None,
) -> list[dict]:
    datos = calcular_indicadores(db, year, trimestre, dimension_id, coordinacion_id)
    insights = []

    if datos["total_actividades"] == 0:
        insights.append({
            "tipo": "info",
            "titulo": "Sin registros en este periodo",
            "mensaje": f"No se encontraron actividades para el {year} Q{trimestre} con los filtros aplicados.",
            "dato_fuente": None,
        })
        return insights

    # 1. Dimensión con mayor actividad
    if datos["por_dimension"]:
        top = datos["por_dimension"][0]
        insights.append({
            "tipo": "destacado",
            "titulo": f"Dimensión más activa: {top['dimension']}",
            "mensaje": (
                f"La dimensión {top['dimension']} concentró {top['actividades']} actividades "
                f"({top['aprendices']} participaciones de aprendices) en el trimestre."
            ),
            "dato_fuente": f"Actividades Q{trimestre}/{year} por dimensión",
        })

    # 2. Dimensión con menor actividad (si hay más de una)
    if len(datos["por_dimension"]) > 1:
        bottom = datos["por_dimension"][-1]
        if bottom["actividades"] < datos["por_dimension"][0]["actividades"] / 2:
            insights.append({
                "tipo": "alerta",
                "titulo": f"Baja actividad en: {bottom['dimension']}",
                "mensaje": (
                    f"La dimensión {bottom['dimension']} registró solo {bottom['actividades']} "
                    f"actividad(es) en el trimestre. Puede requerir refuerzo."
                ),
                "dato_fuente": f"Actividades Q{trimestre}/{year} por dimensión",
            })

    # 3. Dimensiones sin actividad en el periodo
    todas_dims = db.query(Dimension).filter(Dimension.activa == True).all()
    dims_con_datos = {d["dimension"] for d in datos["por_dimension"]}
    dims_sin_datos = [d.nombre for d in todas_dims if d.nombre not in dims_con_datos]
    if dims_sin_datos:
        insights.append({
            "tipo": "alerta",
            "titulo": "Dimensiones sin actividades registradas",
            "mensaje": f"Las siguientes dimensiones no tienen actividades en Q{trimestre}/{year}: {', '.join(dims_sin_datos)}.",
            "dato_fuente": "Catálogo de dimensiones activas vs. registros del periodo",
        })

    # 4. Coordinación con mayor cobertura
    if datos["por_coordinacion"]:
        top_coord = datos["por_coordinacion"][0]
        insights.append({
            "tipo": "destacado",
            "titulo": f"Mayor cobertura: {top_coord['coordinacion']}",
            "mensaje": (
                f"{top_coord['coordinacion']} acumuló {top_coord['aprendices']} participaciones "
                f"de aprendices en {top_coord['fichas']} fichas durante el trimestre."
            ),
            "dato_fuente": "Coberturas por coordinación Q{}/{}".format(trimestre, year),
        })

    # 5. Comparación con trimestre anterior (si hay datos)
    if trimestre > 1:
        datos_ant = calcular_indicadores(db, year, trimestre - 1)
        if datos_ant["total_actividades"] > 0:
            delta = datos["total_actividades"] - datos_ant["total_actividades"]
            delta_pct = round(delta / datos_ant["total_actividades"] * 100, 1)
            tendencia = "aumentó" if delta > 0 else "disminuyó" if delta < 0 else "se mantuvo igual"
            insights.append({
                "tipo": "comparacion",
                "titulo": f"Comparación con Q{trimestre - 1}/{year}",
                "mensaje": (
                    f"El número de actividades {tendencia} en {abs(delta_pct)}% respecto al trimestre anterior "
                    f"({datos_ant['total_actividades']} → {datos['total_actividades']} actividades)."
                ),
                "dato_fuente": f"Actividades Q{trimestre-1}/{year} vs Q{trimestre}/{year}",
            })
        else:
            insights.append({
                "tipo": "info",
                "titulo": f"Sin datos en Q{trimestre - 1}/{year}",
                "mensaje": "No hay registros del trimestre anterior para comparar tendencias.",
                "dato_fuente": None,
            })
    elif trimestre == 1:
        # Buscar Q4 del año anterior
        datos_ant = calcular_indicadores(db, year - 1, 4)
        if datos_ant["total_actividades"] > 0:
            delta = datos["total_actividades"] - datos_ant["total_actividades"]
            delta_pct = round(delta / datos_ant["total_actividades"] * 100, 1)
            tendencia = "aumentó" if delta > 0 else "disminuyó" if delta < 0 else "se mantuvo igual"
            insights.append({
                "tipo": "comparacion",
                "titulo": f"Comparación con Q4/{year - 1}",
                "mensaje": (
                    f"Inicio de año: las actividades {tendencia} en {abs(delta_pct)}% vs el Q4 del año anterior "
                    f"({datos_ant['total_actividades']} → {datos['total_actividades']})."
                ),
                "dato_fuente": f"Actividades Q4/{year - 1} vs Q1/{year}",
            })

    # 6. Actividad con mayor alcance
    if datos["actividades_detalle"]:
        top_act = datos["actividades_detalle"][0]
        if top_act["aprendices"] > 0:
            insights.append({
                "tipo": "destacado",
                "titulo": f"Actividad de mayor alcance",
                "mensaje": (
                    f'"{top_act["nombre"]}" impactó {top_act["aprendices"]} participaciones '
                    f'en {top_act["fichas"]} fichas — la de mayor cobertura del trimestre.'
                ),
                "dato_fuente": "Coberturas por actividad",
            })

    # 7. Aviso de datos insuficientes para análisis profundo
    if datos["total_actividades"] < 3:
        insights.append({
            "tipo": "info",
            "titulo": "Datos insuficientes para análisis completo",
            "mensaje": (
                f"Con {datos['total_actividades']} actividad(es) registradas, el análisis es parcial. "
                "Se recomienda completar los registros del trimestre para obtener observaciones más confiables."
            ),
            "dato_fuente": None,
        })

    return insights
