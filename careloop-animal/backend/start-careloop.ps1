
$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot

if (-not $env:CARELOOP_MEMORY_NAMESPACE) {
    $env:CARELOOP_MEMORY_NAMESPACE = "careloop360-hackathon-v2"
}
$env:HINDSIGHT_API_URL = "https://api.hindsight.vectorize.io"
$env:GROQ_API_URL = "https://api.groq.com/openai/v1"
$env:GROQ_MODEL = "openai/gpt-oss-120b"

function Set-RequiredSecret {
    param([string]$Name)

    if ([string]::IsNullOrWhiteSpace(
        [Environment]::GetEnvironmentVariable($Name, "Process")
    )) {
        $secure = Read-Host "Enter $Name" -AsSecureString

        $value = [System.Net.NetworkCredential]::new(
            "", $secure
        ).Password.Trim()

        if ([string]::IsNullOrWhiteSpace($value)) {
            throw "$Name cannot be empty"
        }

        [Environment]::SetEnvironmentVariable(
            $Name, $value, "Process"
        )
    }
}

Set-RequiredSecret "HINDSIGHT_API_KEY"
Set-RequiredSecret "GROQ_API_KEY"
Set-RequiredSecret "DB_PASSWORD"
Set-RequiredSecret "JWT_SECRET"

$required = @(
    "CARELOOP_MEMORY_NAMESPACE",
    "HINDSIGHT_API_KEY",
    "HINDSIGHT_API_URL",
    "GROQ_API_KEY",
    "GROQ_API_URL",
    "GROQ_MODEL",
    "DB_PASSWORD",
    "JWT_SECRET"
)

Write-Host "`nChecking configuration..." -ForegroundColor Cyan

foreach ($name in $required) {
    $value = [Environment]::GetEnvironmentVariable(
        $name, "Process"
    )

    if ([string]::IsNullOrWhiteSpace($value)) {
        throw "$name is missing"
    }

    Write-Host "$name : READY" -ForegroundColor Green
}

$jar = Join-Path $PSScriptRoot "target\animal360-backend-0.0.1-SNAPSHOT.jar"

if (-not (Test-Path $jar)) {
    throw "Backend JAR not found"
}

if (Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue) {
    throw "Port 8080 is already occupied. Stop the existing backend."
}

Write-Host "`nStarting CareLoop 360 AI..." -ForegroundColor Cyan

& java -jar $jar `
    "--spring.datasource.url=jdbc:postgresql://localhost:5432/animal360_db" `
    "--server.port=8080"

