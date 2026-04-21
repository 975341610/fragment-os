param(
  [switch]$SkipInstall
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptDir

function Write-Step([string]$message) {
  Write-Host "[FragmentOS] $message" -ForegroundColor Cyan
}

function Ensure-Command([string]$name) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    throw "未找到命令: $name，请先安装并配置到 PATH。"
  }
}

try {
  Write-Step "检查 Node.js / npm"
  Ensure-Command node
  Ensure-Command npm

  $nodeVersion = node -v
  $npmVersion = npm -v
  Write-Step "Node: $nodeVersion | npm: $npmVersion"

  if (-not $SkipInstall) {
    $needInstall = -not (Test-Path "$scriptDir\node_modules")
    if ($needInstall) {
      Write-Step "首次启动，正在安装依赖..."
      npm install
    } else {
      Write-Step "检测到 node_modules，跳过安装（如需重装可手动执行 npm install）"
    }
  }

  Write-Step "启动开发环境（Electron + Vite）"
  npm run dev
}
catch {
  Write-Host "[FragmentOS] 启动失败: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "按任意键退出..." -ForegroundColor Yellow
  $null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
  exit 1
}
