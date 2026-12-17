
param(
    [switch]$RefreshCredentials
)

$ErrorActionPreference = "Stop"

$root = $PSScriptRoot
$human = Join-Path $root "careloop-human"
$portal = Join-Path $root "careloop-portal"
$animal = Join-Path $root "careloop-animal"

function Test-Port {
    param([int]$Port)

    return [bool](Get-NetTCPConnection `
        -LocalPort $Port `
        -State Listen `
        -ErrorAction SilentlyContinue)
}

function Set-Secret {
    param(
        [string]$Name,
        [switch]$Force
    )

    $value = [Environment]::GetEnvironmentVariable(
        $Name, "Process"
    )

    if ($Force -or [string]::IsNullOrWhiteSpace($value)) {
        $secure = Read-Host "Enter $Name" -AsSecureString

        $value = [System.Net.NetworkCredential]::new(
            "", $secure
        ).Password
    }

    $value = $value.Trim()

    if ([string]::IsNullOrWhiteSpace($value)) {
        throw "$Name cannot be empty."
    }

    [Environment]::SetEnvironmentVariable(
        $Name, $value, "Process"
    )

    Write-Host "CONFIGURED: $Name" -ForegroundColor Green
}

function Test-Groq {
    try {
        $headers = @{
            Authorization = "Bearer $env:GROQ_API_KEY"
        }

        $body = @{
            model = $env:GROQ_MODEL
            messages = @(
                @{
                    role = "user"
                    content = "Reply only: OK"
                }
            )
        } | ConvertTo-Json -Depth 5

        $response = Invoke-RestMethod `
            -Uri "$env:GROQ_API_URL/chat/completions" `
            -Method Post `
            -Headers $headers `
            -ContentType "application/json" `
            -Body $body `
            -TimeoutSec 30

        if ([string]::IsNullOrWhiteSpace(
            $response.choices[0].message.content
        )) {
            throw "Empty Groq response"
        }

        Write-Host "PASS: Groq AI" -ForegroundColor Green
        return $true
    }
    catch {
        Write-Host "FAIL: Groq - $($_.Exception.Message)" `
            -ForegroundColor Red

        return $false
    }
}

function Test-Hindsight {
    try {
        $headers = @{
            Authorization = "Bearer $env:HINDSIGHT_API_KEY"
        }

        $response = Invoke-WebRequest `
            -Uri "$env:HINDSIGHT_API_URL/v1/default/banks" `
            -Method Get `
            -Headers $headers `
            -UseBasicParsing `
            -TimeoutSec 30

        if ($response.StatusCode -ne 200) {
            throw "Unexpected Hindsight HTTP status"
        }

        Write-Host "PASS: Hindsight API" -ForegroundColor Green
        return $true
    }
    catch {
        Write-Host "FAIL: Hindsight - $($_.Exception.Message)" `
            -ForegroundColor Red

        return $false
    }
}

function Start-ServiceWindow {
    param(
        [string]$Name,
        [int]$Port,
        [string]$Directory,
        [string]$Command
    )

    if (Test-Port $Port) {
        Write-Host "SKIPPED: $Name - Port $Port occupied" `
            -ForegroundColor Yellow
        return
    }

    if (-not (Test-Path $Directory)) {
        throw "Directory not found: $Directory"
    }

    $script = @"
`$Host.UI.RawUI.WindowTitle = '$Name'
Set-Location '$Directory'
$Command
"@

    $encoded = [Convert]::ToBase64String(
        [Text.Encoding]::Unicode.GetBytes($script)
    )

    $savedSecrets = @{}

    $sensitiveVariables = @(
        "GROQ_API_KEY",
        "HINDSIGHT_API_KEY",
        "OPENAI_API_KEY",
        "DB_PASSWORD",
        "JWT_SECRET",
        "CARELOOP_SECRET_KEY",
        "SMTP_PASSWORD",
        "SMTP_PASS"
    )

    try {
        if ($Port -in @(5173, 5174, 3000)) {
            foreach ($variable in $sensitiveVariables) {
                $savedSecrets[$variable] =
                    [Environment]::GetEnvironmentVariable(
                        $variable, "Process"
                    )

                [Environment]::SetEnvironmentVariable(
                    $variable, $null, "Process"
                )
            }
        }

        Start-Process powershell.exe -ArgumentList @(
            "-NoProfile",
            "-NoExit",
            "-EncodedCommand",
            $encoded
        )
    }
    finally {
        foreach ($variable in $savedSecrets.Keys) {
            [Environment]::SetEnvironmentVariable(
                $variable,
                $savedSecrets[$variable],
                "Process"
            )
        }
    }

    Write-Host "LAUNCHED: $Name" -ForegroundColor Green
}

Clear-Host

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "       CARELOOP 360 AI STARTUP" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Shared AI configuration

$env:GROQ_API_URL = "https://api.groq.com/openai/v1"
$env:GROQ_MODEL = "openai/gpt-oss-120b"
$env:HINDSIGHT_API_URL = "https://api.hindsight.vectorize.io"
if (-not $env:CARELOOP_MEMORY_NAMESPACE) {
    $env:CARELOOP_MEMORY_NAMESPACE = "careloop360-demo"
}

# Configure and validate Groq

Set-Secret "GROQ_API_KEY" -Force:$RefreshCredentials

if (-not (Test-Groq)) {
    Write-Host "Re-enter valid Groq credentials." `
        -ForegroundColor Yellow

    Set-Secret "GROQ_API_KEY" -Force

    if (-not (Test-Groq)) {
        throw "Groq validation failed. Startup cancelled."
    }
}

# Configure and validate Hindsight

Set-Secret "HINDSIGHT_API_KEY" -Force:$RefreshCredentials

if (-not (Test-Hindsight)) {
    Write-Host "Re-enter valid Hindsight credentials." `
        -ForegroundColor Yellow

    Set-Secret "HINDSIGHT_API_KEY" -Force

    if (-not (Test-Hindsight)) {
        throw "Hindsight validation failed. Startup cancelled."
    }
}

# Human backend security configuration

if (-not (Test-Port 8000)) {
    if ([string]::IsNullOrWhiteSpace(
        $env:CARELOOP_SECRET_KEY
    )) {
        $env:CARELOOP_SECRET_KEY = (
            & "$human\.venv\Scripts\python.exe" `
                -c "import secrets; print(secrets.token_hex(32))"
        ).Trim()
    }
}

# Animal backend security configuration

if (-not (Test-Port 8080)) {
    Set-Secret "DB_PASSWORD"
    Set-Secret "JWT_SECRET"
}

Write-Host "`nAI credential validation completed." `
    -ForegroundColor Green

# Start backends

Start-ServiceWindow `
    -Name "Human Backend" `
    -Port 8000 `
    -Directory $human `
    -Command ".\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"

Start-ServiceWindow `
    -Name "Animal Backend" `
    -Port 8080 `
    -Directory "$animal\backend" `
    -Command "powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\start-careloop.ps1"

# Start frontends

Start-ServiceWindow `
    -Name "Human Frontend" `
    -Port 5174 `
    -Directory "$human\frontend" `
    -Command "npm.cmd run dev -- --host localhost --port 5174 --strictPort"

Start-ServiceWindow `
    -Name "Animal Frontend" `
    -Port 5173 `
    -Directory "$animal\frontend" `
    -Command '$env:VITE_API_BASE_URL="http://localhost:8080/api"; npm.cmd run dev -- --host localhost --port 5173 --strictPort'

Start-ServiceWindow `
    -Name "CareLoop Portal" `
    -Port 3000 `
    -Directory $portal `
    -Command "npm.cmd run dev -- --host localhost --port 3000 --strictPort"

Write-Host "`nWaiting for services..." -ForegroundColor Cyan

$services = @(
    @{Name="Human Backend"; Url="http://127.0.0.1:8000/health"},
    @{Name="Animal Backend"; Url="http://localhost:8080/api/health"},
    @{Name="Human Frontend"; Url="http://localhost:5174"},
    @{Name="Animal Frontend"; Url="http://localhost:5173"},
    @{Name="CareLoop Portal"; Url="http://localhost:3000"}
)

$onlineCount = 0

foreach ($service in $services) {
    $online = $false

    for ($attempt = 1; $attempt -le 30; $attempt++) {
        try {
            $response = Invoke-WebRequest `
                -Uri $service.Url `
                -UseBasicParsing `
                -TimeoutSec 3

            if ($response.StatusCode -eq 200) {
                $online = $true
                break
            }
        }
        catch {
            Start-Sleep -Seconds 2
        }
    }

    if ($online) {
        $onlineCount++

        Write-Host "ONLINE: $($service.Name)" `
            -ForegroundColor Green
    }
    else {
        Write-Host "CHECK: $($service.Name)" `
            -ForegroundColor Red
    }
}

Write-Host "`n========================================" `
    -ForegroundColor Cyan

Write-Host "Services online: $onlineCount/5"

if ($onlineCount -eq 5) {
    Write-Host "CARELOOP 360 SERVICES ONLINE" `
        -ForegroundColor Green
}
else {
    Write-Host "STARTUP INCOMPLETE" `
        -ForegroundColor Yellow
}

Write-Host "Portal: http://localhost:3000" `
    -ForegroundColor Cyan

Write-Host "AI functionality requires browser verification."

Write-Host "========================================" `
    -ForegroundColor Cyan





