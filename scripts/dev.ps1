# PowerShell script to start all development servers
# Run this script from the project root: .\scripts\dev.ps1

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  HTML to Design - Development Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Node.js is installed
if (!(Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Error: Node.js is not installed. Please install Node.js 20 or later." -ForegroundColor Red
    exit 1
}

$nodeVersion = node --version
Write-Host "Node.js version: $nodeVersion" -ForegroundColor Green

# Get project root
$projectRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $projectRoot

Write-Host ""
Write-Host "Installing dependencies..." -ForegroundColor Yellow
Write-Host ""

# Install dependencies in parallel
$jobs = @()

$jobs += Start-Job -ScriptBlock {
    param($path)
    Set-Location $path
    npm install 2>&1
} -ArgumentList "$projectRoot\server"

$jobs += Start-Job -ScriptBlock {
    param($path)
    Set-Location $path
    npm install 2>&1
} -ArgumentList "$projectRoot\extension"

$jobs += Start-Job -ScriptBlock {
    param($path)
    Set-Location $path
    npm install 2>&1
} -ArgumentList "$projectRoot\plugin"

# Wait for all installs to complete
$jobs | Wait-Job | Out-Null
$jobs | ForEach-Object {
    $output = Receive-Job $_
    if ($output -match "error") {
        Write-Host $output -ForegroundColor Red
    }
    Remove-Job $_
}

Write-Host ""
Write-Host "Starting services..." -ForegroundColor Yellow
Write-Host ""

# Start Server
Start-Process -FilePath "cmd" -ArgumentList "/c cd /d `"$projectRoot\server`" && npm run dev" -WindowStyle Normal

# Start Extension build
Start-Process -FilePath "cmd" -ArgumentList "/c cd /d `"$projectRoot\extension`" && npm run watch" -WindowStyle Normal

# Start Plugin build
Start-Process -FilePath "cmd" -ArgumentList "/c cd /d `"$projectRoot\plugin`" && npm run watch" -WindowStyle Normal

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  All services started!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Server:     http://localhost:3333" -ForegroundColor Cyan
Write-Host "Extension:  Load from extension/dist in chrome://extensions" -ForegroundColor Cyan
Write-Host "Plugin:     Import manifest from plugin/dist/manifest.json in Figma" -ForegroundColor Cyan
Write-Host ""
