@echo off
chcp 65001 > nul
title 幻の名城 蘇る安土城 VR - Azuchi Castle VR Launcher

echo ===================================================
echo   🏯 幻の名城 蘇る安土城 VR (Azuchi Castle VR)
echo   天正時代の安土城・天主・琵琶湖をVRで体験
echo ===================================================
echo.
echo サーバーを起動し、ブラウザを開きます...
echo.

start "" "http://localhost:8081"
node "%~dp0server.js"

pause
