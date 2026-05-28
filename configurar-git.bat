@echo off
title GitHub Setup

cd /d "C:\Users\alter\OneDrive\Documentos\Claude\Projects\Calendário condominial"

echo.
echo ========================================
echo   CONFIGURACAO INICIAL - Execute 1x
echo ========================================
echo.

git --version >nul 2>&1
if errorlevel 1 (
    echo ERRO: Git nao encontrado.
    echo Baixe em: https://git-scm.com/download/win
    pause
    exit /b 1
)

if exist ".git" (
    echo Removendo repositorio antigo...
    rmdir /s /q ".git"
)

if exist ".git" (
    echo ERRO: Nao foi possivel remover a pasta .git
    echo Delete manualmente a pasta .git e rode novamente.
    pause
    exit /b 1
)

git config --global user.name "Alternativa Servicos"
git config --global user.email "alternativaservicospe@gmail.com"
git config --global init.defaultBranch main

git init
git branch -M main
git remote add origin https://github.com/alternativaservicospe-blip/calendario.git
git add .
git commit -m "Versao inicial - Calendario Condominial"

echo.
echo Enviando para o GitHub...
echo Uma janela de login pode abrir no navegador.
echo.

git push -u origin main --force

echo.
if errorlevel 1 (
    echo ERRO no push. Verifique login e tente novamente.
) else (
    echo ========================================
    echo  SUCESSO! Repositorio enviado.
    echo  Proximos envios: use sincronizar.bat
    echo ========================================
)
echo.
pause
