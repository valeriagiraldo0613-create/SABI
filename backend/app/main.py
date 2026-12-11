from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, engine
from .routers import dimensiones, actividades, catalogs, indicadores, reportes, intelligence

# Crear tablas si no existen (útil para dev sin Docker)
# Se ignora si la BD no está disponible al iniciar en modo import/test
try:
    Base.metadata.create_all(bind=engine)
except Exception:
    pass

app = FastAPI(
    title="SABI API",
    description="Sistema Automatizado de Bienestar e Informes — API REST",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rutas bajo /api/v1
PREFIX = "/api/v1"
app.include_router(dimensiones.router, prefix=PREFIX)
app.include_router(actividades.router, prefix=PREFIX)
app.include_router(catalogs.router, prefix=PREFIX)
app.include_router(indicadores.router, prefix=PREFIX)
app.include_router(reportes.router, prefix=PREFIX)
app.include_router(intelligence.router, prefix=PREFIX)


@app.get("/health")
def health():
    return {"status": "ok", "app": "SABI API v1.0"}
