@echo off
chcp 65001 >nul
title Sincronizando com GitHub...

cd /d "C:\Users\alter\OneDrive\Documentos\Claude\Projects\Calendário condominial"

echo.
echo ========================================
echo   CALENDÁRIO CONDOMINIAL — GitHub Sync
echo ========================================
echo.

REM Verifica se há mudanças
git status --short
echo.

REM Adiciona todos os arquivos modificados
git add .

REM Commit com data e hora automáticos
set DATAHORA=%date:~6,4%-%date:~3,2%-%date:~0,2% %time:~0,2%:%time:~3,2%
git commit -m "Auto-sync: %DATAHORA%"

REM Envia para o GitHub
git push origin main

echo.
if %ERRORLEVEL% EQU 0 (
    echo ✅ Sincronizado com sucesso!
) else (
    echo ⚠️  Verifique a conexão ou se há alterações novas.
)
echo.
pause
