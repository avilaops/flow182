#!/usr/bin/env pwsh
# Teste signup e login no Gitness

Write-Host "`n=== TESTE SIGNUP GITNESS ===" -ForegroundColor Cyan

$base = "http://localhost:3000"
$headers = @{
    "Content-Type" = "application/json"
}

# 1. Criar novo usuário via signup
Write-Host "`n[1] POST /api/v1/register (novo usuário)" -ForegroundColor Yellow
$signupBody = @{
    uid = "flow182admin"
    email = "flow182@avilaops.com"
    display_name = "Flow182 Admin"
    password = "Flow182@2026"
} | ConvertTo-Json

try {
    $signupResponse = Invoke-WebRequest -Uri "$base/api/v1/register" -Method POST -Body $signupBody -Headers $headers -UseBasicParsing
    Write-Host "✅ Signup Status: $($signupResponse.StatusCode)" -ForegroundColor Green
    $signupData = $signupResponse.Content | ConvertFrom-Json
    Write-Host "   User: $($signupData.uid) - $($signupData.email)" -ForegroundColor Gray
} catch {
    Write-Host "⚠️ Signup falhou (pode já existir): $($_.Exception.Message)" -ForegroundColor Yellow
}

# 2. Login com novo usuário
Write-Host "`n[2] POST /api/v1/login (flow182admin)" -ForegroundColor Yellow
$loginBody = @{
    login_identifier = "flow182admin"
    password = "Flow182@2026"
} | ConvertTo-Json

try {
    $loginResponse = Invoke-WebRequest -Uri "$base/api/v1/login?include_cookie=true" -Method POST -Body $loginBody -Headers $headers -UseBasicParsing
    Write-Host "✅ Login Status: $($loginResponse.StatusCode)" -ForegroundColor Green
    $loginData = $loginResponse.Content | ConvertFrom-Json
    Write-Host "   Access Token: $($loginData.access_token.Substring(0, 30))..." -ForegroundColor Gray
    $global:token = $loginData.access_token
} catch {
    Write-Host "❌ Login falhou: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $responseBody = $reader.ReadToEnd()
        Write-Host "   Response: $responseBody" -ForegroundColor Gray
    }
}

# 3. Obter dados do usuário autenticado
if ($global:token) {
    Write-Host "`n[3] GET /api/v1/user (usuário autenticado)" -ForegroundColor Yellow
    $authHeaders = @{
        "Content-Type" = "application/json"
        "Authorization" = "Bearer $global:token"
    }
    
    try {
        $user = Invoke-RestMethod -Uri "$base/api/v1/user" -Method GET -Headers $authHeaders
        Write-Host "✅ User UID: $($user.uid)" -ForegroundColor Green
        Write-Host "   Email: $($user.email)" -ForegroundColor Gray
        Write-Host "   Admin: $($user.admin)" -ForegroundColor Gray
        Write-Host "   ID: $($user.id)" -ForegroundColor Gray
    } catch {
        Write-Host "❌ Falhou: $($_.Exception.Message)" -ForegroundColor Red
    }
    
    # 4. Criar um space (organização)
    Write-Host "`n[4] POST /api/v1/spaces (criar space)" -ForegroundColor Yellow
    $spaceBody = @{
        parent_ref = "/"
        uid = "flow182"
        description = "Flow182 AI App Builder Projects"
    } | ConvertTo-Json
    
    try {
        $space = Invoke-RestMethod -Uri "$base/api/v1/spaces" -Method POST -Body $spaceBody -Headers $authHeaders
        Write-Host "✅ Space criado: $($space.path)" -ForegroundColor Green
        Write-Host "   ID: $($space.id)" -ForegroundColor Gray
        $global:spacePath = $space.path
    } catch {
        Write-Host "⚠️ Falhou (pode já existir): $($_.Exception.Message)" -ForegroundColor Yellow
        # Se já existe, usar mesmo assim
        $global:spacePath = "flow182"
    }
    
    # 5. Listar spaces
    Write-Host "`n[5] GET /api/v1/spaces (listar todos)" -ForegroundColor Yellow
    try {
        $spaces = Invoke-RestMethod -Uri "$base/api/v1/spaces" -Method GET -Headers $authHeaders
        Write-Host "✅ Spaces encontrados: $($spaces.Count)" -ForegroundColor Green
        $spaces | ForEach-Object {
            Write-Host "   - $($_.path) (ID: $($_.id))" -ForegroundColor Gray
        }
    } catch {
        Write-Host "❌ Falhou: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Resumo
Write-Host "`n=== RESUMO ===" -ForegroundColor Cyan
if ($global:token) {
    Write-Host "✅ Token obtido com sucesso!" -ForegroundColor Green
    Write-Host "✅ Space disponível: $global:spacePath" -ForegroundColor Green
    Write-Host "`n📝 Salvar em .env.local:" -ForegroundColor Yellow
    Write-Host "HARNESS_ADMIN_EMAIL=flow182@avilaops.com" -ForegroundColor White
    Write-Host "HARNESS_ADMIN_PASSWORD=Flow182@2026" -ForegroundColor White
    Write-Host "HARNESS_SPACE_PATH=flow182" -ForegroundColor White
} else {
    Write-Host "❌ Não foi possível autenticar" -ForegroundColor Red
}

Write-Host ""
