@echo off
echo ============================================================
echo  SABI -- Sistema Automatizado de Bienestar e Informes
echo ============================================================
echo.

REM Verificar Docker
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Docker no esta instalado o no esta corriendo.
    echo Instala Docker Desktop desde https://www.docker.com/products/docker-desktop/
    pause
    exit /b 1
)

echo Levantando SABI con Docker Compose...
docker compose up --build -d

echo.
echo ============================================================
echo  SABI listo!
echo.
echo  Frontend:  http://localhost:3000
echo  API Docs:  http://localhost:8000/api/docs
echo  Health:    http://localhost:8000/health
echo ============================================================
echo.
start "" "http://localhost:3000"
pause
