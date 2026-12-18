@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."

echo [1/2] 清理旧的 releases\frontend 构建产物...
node -e "const fs=require('fs'),path=require('path');const d=path.join(process.cwd(),'releases','frontend');(function clear(x){if(!fs.existsSync(x))return;for(const n of fs.readdirSync(x)){const p=path.join(x,n);try{if(fs.statSync(p).isDirectory()){clear(p);fs.rmdirSync(p)}else{fs.unlinkSync(p)}}catch(e){console.error(e.message);process.exit(1)}}})(d);"
if errorlevel 1 (
  echo 清理失败，已中止。
  pause
  exit /b 1
)

echo [2/2] 构建前端到 releases\frontend ...
call npm run build:frontend
if errorlevel 1 (
  echo 构建失败，已中止。
  pause
  exit /b 1
)

echo.
echo 完成：releases\frontend
pause
