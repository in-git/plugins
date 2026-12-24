@echo off
chcp 65001 >nul
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo [pack] Node.js not found. Please install Node.js first.
  exit /b 1
)

node scripts\bump-version.mjs
if errorlevel 1 exit /b 1

node scripts\build.mjs
if errorlevel 1 exit /b 1

node scripts\pack.mjs
if errorlevel 1 exit /b 1
