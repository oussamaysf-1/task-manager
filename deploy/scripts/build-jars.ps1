# Build des JAR Spring Boot via conteneur Maven (sans installation locale)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Artifacts = Join-Path $Root "deploy\artifacts"
New-Item -ItemType Directory -Force -Path $Artifacts | Out-Null

$MavenImage = "maven:3.9.6-eclipse-temurin-21"

function Build-Jar($ServiceName, $JarName) {
    $Path = Join-Path $Root $ServiceName
    Write-Host "Build $ServiceName..."
    docker run --rm `
        -v "${Path}:/app" `
        -w /app `
        $MavenImage `
        mvn -q -DskipTests clean package
    Copy-Item (Join-Path $Path "target\$JarName") $Artifacts -Force
}

Build-Jar "auth-service" "authservice-0.0.1-SNAPSHOT.jar"
Build-Jar "task-service" "taskmanager-0.0.1-SNAPSHOT.jar"
Write-Host "OK — JARs dans deploy\artifacts\"
