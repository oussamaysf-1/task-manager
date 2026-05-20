# Déploie le build React vers S3
# Usage: .\deploy-frontend-s3.ps1 -BucketName "todo-task-frontend-votrenom-20260520"
param(
    [Parameter(Mandatory = $true)]
    [string]$BucketName,
    [string]$Region = "eu-west-3"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Frontend = Join-Path $Root "frontend"
$Dist = Join-Path $Frontend "dist"

Push-Location $Frontend
npm ci
npm run build
Pop-Location

if (-not (Test-Path $Dist)) {
    throw "Build manquant: $Dist"
}

aws s3 sync $Dist "s3://$BucketName/" --delete --region $Region
Write-Host "Frontend déployé sur s3://$BucketName/"
