# SABI — Sistema Automatizado de Bienestar e Informes

> *Conectamos bienestar, impulsamos resultados*

Stack: React 18 + FastAPI + PostgreSQL 16

---

## Arranque rápido (con Docker)

```bash
cd C:\Users\sena\sabi

# 1. Copia el archivo de entorno
copy .env.example .env

# 2. Levanta todo
docker compose up --build
```

| Servicio  | URL                                   |
|-----------|---------------------------------------|
| Frontend  | http://localhost:3000                 |
| Backend   | http://localhost:8000                 |
| API Docs  | http://localhost:8000/api/docs        |
| Health    | http://localhost:8000/health          |

---

## Arranque sin Docker (desarrollo)

### Backend

```bash
cd C:\Users\sena\sabi\backend

# Instala dependencias
pip install -r requirements.txt

# Configura la BD (necesita PostgreSQL corriendo)
set DATABASE_URL=postgresql://sabi_user:sabi_pass@localhost:5432/sabi_db

# Arranca
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd C:\Users\sena\sabi\frontend

npm install
npm run dev
# → http://localhost:5173
```

---

## Datos de prueba

El archivo `db/init.sql` incluye datos semilla realistas:
- 6 dimensiones configuradas
- 4 coordinaciones
- 8 programas de formación
- 20 actividades distribuidas en los 4 trimestres de 2025
- Coberturas con aprendices y fichas impactadas reales

---

## Rutas de la API

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /health | Estado del servicio |
| GET/POST | /api/v1/dimensiones | Catálogo de dimensiones |
| GET/POST | /api/v1/actividades | Registro de actividades |
| POST | /api/v1/actividades/{id}/coberturas | Registrar cobertura |
| GET | /api/v1/indicadores | Indicadores por periodo |
| GET | /api/v1/reportes/trimestral | Informe consolidado |
| GET | /api/v1/reportes/exportar/pdf | Exportar PDF |
| GET | /api/v1/reportes/exportar/excel | Exportar Excel |
| GET | /api/v1/intelligence/insights | SABI Intelligence |

---

## Roles del sistema

| Rol | Función |
|-----|---------|
| Profesional de Bienestar | Registra actividades y coberturas |
| Coordinador | Consulta indicadores, genera informes |
| Administrador | Gestiona dimensiones y catálogos |
