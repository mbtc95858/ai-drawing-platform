#!/usr/bin/env pwsh
# 开发服务启动脚本

Write-Host "🚀 启动 AI Drawing Platform 开发服务" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green

# 检查是否在项目根目录
if (-not (Test-Path "webapp")) {
    Write-Host "❌ 请在项目根目录运行此脚本" -ForegroundColor Red
    exit 1
}

# 检查后端环境
if (-not (Test-Path "webapp/backend/.venv")) {
    Write-Host "❌ 后端虚拟环境未找到，请先运行 scripts/dev-setup.ps1" -ForegroundColor Red
    exit 1
}

# 检查前端依赖
if (-not (Test-Path "webapp/frontend/node_modules")) {
    Write-Host "❌ 前端依赖未安装，请先运行 scripts/dev-setup.ps1" -ForegroundColor Red
    exit 1
}

Write-Host "🔧 启动后端服务..." -ForegroundColor Yellow

# 启动后端服务（后台）
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'webapp/backend'; .venv\Scripts\activate; python main.py" -WindowStyle Normal

Write-Host "⏳ 等待后端服务启动..." -ForegroundColor Cyan
Start-Sleep -Seconds 3

Write-Host "🎨 启动前端服务..." -ForegroundColor Yellow

# 启动前端服务（后台）
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'webapp/frontend'; npm run dev" -WindowStyle Normal

Write-Host "⏳ 等待前端服务启动..." -ForegroundColor Cyan
Start-Sleep -Seconds 5

Write-Host ""
Write-Host "✅ 开发服务已启动！" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "🌐 访问地址:" -ForegroundColor Cyan
Write-Host "   前端界面: http://localhost:3000" -ForegroundColor White
Write-Host "   后端API:  http://localhost:8000" -ForegroundColor White
Write-Host "   API文档:  http://localhost:8000/docs" -ForegroundColor White
Write-Host ""
Write-Host "🛑 停止服务: 关闭对应的 PowerShell 窗口" -ForegroundColor Yellow
Write-Host "📚 更多信息请查看 README.md" -ForegroundColor Cyan

# 等待用户输入
Write-Host ""
Write-Host "按任意键退出..." -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")