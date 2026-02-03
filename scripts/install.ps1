# PowerShell script to install all dependencies
# Run this script from the project root: .\scripts\install.ps1

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  HTML to Design - Install Dependencies" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Get project root
$projectRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $projectRoot

Write-Host "Installing Server dependencies..." -ForegroundColor Yellow
Set-Location "$projectRoot\server"
npm install

Write-Host ""
Write-Host "Installing Extension dependencies..." -ForegroundColor Yellow
Set-Location "$projectRoot\extension"
npm install

Write-Host ""
Write-Host "Installing Plugin dependencies..." -ForegroundColor Yellow
Set-Location "$projectRoot\plugin"
npm install

Set-Location $projectRoot

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  All dependencies installed!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
