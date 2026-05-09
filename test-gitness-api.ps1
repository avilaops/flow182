#!/usr/bin/env pwsh
# Testa API do Gitness para descobrir rotas corretas

Write-Host "`n=== TESTE API GITNESS ===" -ForegroundColor Cyan

$base = "http://localhost:3000"
$headers = @{
    "Content-Type" = "application/json"
}

# 1. Testar config do sistema
Write-Host "`n[1] GET /api/v1/system/config" -ForegroundColor Yellow
try {
    $config = Invoke-RestMethod -Uri "$base/api/v1/system/config" -Method GET -Headers $headers
    Write-Host "✅ Config: $($config | ConvertTo-Json -Depth 1)" -ForegroundColor Green
} catch {
    Write-Host "❌ Falhou: $($_.Exception.Message)" -ForegroundColor Red
}

# 2. Testar login com admin padrão
Write-Host "`n[2] POST /api/v1/login (admin)" -ForegroundColor Yellow
$loginBody = @{
    login_identifier = "admin"
    password = "7Aciqgr7@"
} | ConvertTo-Json

try {
    $response = Invoke-WebRequest -Uri "$base/api/v1/login?include_cookie=true" -Method POST -Body $loginBody -Headers $headers -UseBasicParsing
    Write-Host "✅ Status: $($response.StatusCode)" -ForegroundColor Green
    $loginData = $response.Content | ConvertFrom-Json
    Write-Host "   Response: $($loginData | ConvertTo-Json)" -ForegroundColor Gray
    
    # Salvar token para próximas requests
    $global:token = $loginData.access_token
} catch {
    Write-Host "❌ Falhou: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $responseBody = $reader.ReadToEnd()
        Write-Host "   Response: $responseBody" -ForegroundColor Gray
    }
}

# 3. Listar spaces
if ($global:token) {
    Write-Host "`n[3] GET /api/v1/spaces" -ForegroundColor Yellow
    $authHeaders = @{
        "Content-Type" = "application/json"
        "Authorization" = "Bearer $global:token"
    }
    
    try {
        $spaces = Invoke-RestMethod -Uri "$base/api/v1/spaces" -Method GET -Headers $authHeaders
        Write-Host "✅ Spaces encontrados: $($spaces.Count)" -ForegroundColor Green
        if ($spaces.Count -gt 0) {
            $spaces | ForEach-Object {
                Write-Host "   - $($_.path) ($($_.id))" -ForegroundColor Gray
            }
        }
    } catch {
        Write-Host "❌ Falhou: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# 4. Listar usuário atual
if ($global:token) {
    Write-Host "`n[4] GET /api/v1/user" -ForegroundColor Yellow
    try {
        $user = Invoke-RestMethod -Uri "$base/api/v1/user" -Method GET -Headers $authHeaders
        Write-Host "✅ Usuário: $($user | ConvertTo-Json)" -ForegroundColor Green
    } catch {
        Write-Host "❌ Falhou: $($_.Exception.Message)" -ForegroundColor Red
    }
}

Write-Host ""
