#!/usr/bin/env pwsh
# 开发环境快速设置脚本

Write-Host "🚀 AI Drawing Platform - 开发环境设置" -ForegroundColor Green
Write-Host "===========================================" -ForegroundColor Green

# 检查必要工具
function Test-Command($command) {
    try {
        Get-Command $command -ErrorAction Stop
        return $true
    } catch {
        return $false
    }
}

Write-Host "📋 检查开发环境..." -ForegroundColor Yellow

# 检查 Node.js
if (Test-Command "node") {
    $nodeVersion = node --version
    Write-Host "✅ Node.js: $nodeVersion" -ForegroundColor Green
} else {
    Write-Host "❌ Node.js 未安装，请先安装 Node.js >= 18.0.0" -ForegroundColor Red
    exit 1
}

# 检查 Python
if (Test-Command "python") {
    $pythonVersion = python --version
    Write-Host "✅ Python: $pythonVersion" -ForegroundColor Green
} else {
    Write-Host "❌ Python 未安装，请先安装 Python >= 3.11" -ForegroundColor Red
    exit 1
}

# 检查 Docker (可选)
if (Test-Command "docker") {
    $dockerVersion = docker --version
    Write-Host "✅ Docker: $dockerVersion" -ForegroundColor Green
} else {
    Write-Host "⚠️  Docker 未安装，将跳过容器化部署选项" -ForegroundColor Yellow
}

# 检查 FFmpeg
if (Test-Command "ffmpeg") {
    $ffmpegVersion = ffmpeg -version | Select-Object -First 1
    Write-Host "✅ FFmpeg: $ffmpegVersion" -ForegroundColor Green
} else {
    Write-Host "⚠️  FFmpeg 未安装，媒体处理功能可能受限" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "🔧 设置后端环境..." -ForegroundColor Yellow

# 设置后端
Set-Location "webapp/backend"

# 检查虚拟环境
if (-not (Test-Path ".venv")) {
    Write-Host "📦 创建 Python 虚拟环境..." -ForegroundColor Cyan
    python -m venv .venv
}

# 激活虚拟环境
Write-Host "🔌 激活虚拟环境..." -ForegroundColor Cyan
& ".venv\Scripts\Activate.ps1"

# 安装依赖
Write-Host "📥 安装 Python 依赖..." -ForegroundColor Cyan
pip install -r requirements.txt

# 检查环境配置
if (-not (Test-Path ".env")) {
    Write-Host "⚙️  创建环境配置文件..." -ForegroundColor Cyan
    Copy-Item ".env.example" ".env"
    Write-Host "📝 请编辑 .env 文件配置必要参数" -ForegroundColor Yellow
}

Set-Location "../../"

Write-Host ""
Write-Host "🎨 设置前端环境..." -ForegroundColor Yellow

# 设置前端
Set-Location "webapp/frontend"

# 安装依赖
Write-Host "📥 安装 Node.js 依赖..." -ForegroundColor Cyan
npm install

Set-Location "../../"

Write-Host ""
Write-Host "✅ 开发环境设置完成！" -ForegroundColor Green
Write-Host "===========================================" -ForegroundColor Green
Write-Host ""
Write-Host "🚀 启动开发服务器:" -ForegroundColor Cyan
Write-Host "   后端: cd webapp/backend && .venv\Scripts\activate && python main.py" -ForegroundColor White
Write-Host "   前端: cd webapp/frontend && npm run dev" -ForegroundColor White
Write-Host ""
Write-Host "🐳 或使用 Docker:" -ForegroundColor Cyan
Write-Host "   docker-compose up --build" -ForegroundColor White
Write-Host ""
Write-Host "📚 更多信息请查看 README.md" -ForegroundColor Cyan