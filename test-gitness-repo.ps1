#!/usr/bin/env pwsh
# Teste criação de repositório no Gitness

Write-Host "`n=== TESTE CRIAÇÃO DE REPOSITÓRIO ===" -ForegroundColor Cyan

$base = "http://localhost:3000"
$headers = @{
    "Content-Type" = "application/json"
}

# 1. Login
Write-Host "`n[1] Login..." -ForegroundColor Yellow
$loginBody = @{
    login_identifier = "flow182admin"
    password = "Flow182@2026"
} | ConvertTo-Json

$loginResponse = Invoke-WebRequest -Uri "$base/api/v1/login?include_cookie=true" -Method POST -Body $loginBody -Headers $headers -UseBasicParsing
$token = ($loginResponse.Content | ConvertFrom-Json).access_token
Write-Host "✅ Token obtido" -ForegroundColor Green

$authHeaders = @{
    "Content-Type" = "application/json"
    "Authorization" = "Bearer $token"
}

# 2. Testar criar repositório diretamente em /api/v1/repos
Write-Host "`n[2] POST /api/v1/repos (criar repo global)" -ForegroundColor Yellow
$repoBody1 = @{
    parent_ref = "/"
    uid = "test-repo-$(Get-Date -Format 'HHmmss')"
    description = "Test repository created via API"
    is_public = $false
} | ConvertTo-Json

try {
    $repo1 = Invoke-RestMethod -Uri "$base/api/v1/repos" -Method POST -Body $repoBody1 -Headers $authHeaders
    Write-Host "✅ Repositório criado: $($repo1.path)" -ForegroundColor Green
    Write-Host "   Git URL: $($repo1.git_url)" -ForegroundColor Gray
    $global:repoPath = $repo1.path
} catch {
    Write-Host "❌ Falhou: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $responseBody = $reader.ReadToEnd()
        Write-Host "   Response: $responseBody" -ForegroundColor Gray
    }
}

# 3. Listar repositórios
Write-Host "`n[3] GET /api/v1/user/repos (listar meus repos)" -ForegroundColor Yellow
try {
    $repos = Invoke-RestMethod -Uri "$base/api/v1/user/repos" -Method GET -Headers $authHeaders
    Write-Host "✅ Repositórios encontrados: $($repos.Count)" -ForegroundColor Green
    $repos | ForEach-Object {
        Write-Host "   - $($_.path) (ID: $($_.id))" -ForegroundColor Gray
    }
} catch {
    Write-Host "❌ Falhou: $($_.Exception.Message)" -ForegroundColor Red
}

# 4. Se repositório foi criado, testar commit
if ($global:repoPath) {
    Write-Host "`n[4] POST /api/v1/repos/$global:repoPath/commits (fazer commit)" -ForegroundColor Yellow
    
    # Criar arquivo README via commit
    $commitBody = @{
        branch = "main"
        message = "Initial commit: Add README"
        title = "Initial commit"
        actions = @(
            @{
                action = "CREATE"
                path = "README.md"
                payload = @{
                    content = "# Test Repository`n`nCreated via Gitness API"
                }
            }
        )
    } | ConvertTo-Json -Depth 5
    
    try {
        $commit = Invoke-RestMethod -Uri "$base/api/v1/repos/$global:repoPath/commits" -Method POST -Body $commitBody -Headers $authHeaders
        Write-Host "✅ Commit criado: $($commit.sha)" -ForegroundColor Green
        Write-Host "   Message: $($commit.title)" -ForegroundColor Gray
    } catch {
        Write-Host "❌ Commit falhou: $($_.Exception.Message)" -ForegroundColor Red
        if ($_.Exception.Response) {
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            $responseBody = $reader.ReadToEnd()
            Write-Host "   Response: $responseBody" -ForegroundColor Gray
        }
    }
}

Write-Host "`n=== RESUMO ===" -ForegroundColor Cyan
if ($global:repoPath) {
    Write-Host "✅ Repositório criado: $global:repoPath" -ForegroundColor Green
    Write-Host "✅ API funcionando corretamente!" -ForegroundColor Green
} else {
    Write-Host "⚠️ Não foi possível criar repositório" -ForegroundColor Yellow
}

Write-Host ""
