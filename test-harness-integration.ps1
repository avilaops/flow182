# Test Harness Integration
# Testa todos os endpoints e a integração Flow182 <-> Harness

Write-Host "`n===================================" -ForegroundColor Cyan
Write-Host "Flow182 + Harness Integration Test" -ForegroundColor Cyan
Write-Host "===================================`n" -ForegroundColor Cyan

$baseUrl = "http://localhost:3183"
$harnessUrl = "http://localhost:3000"

# 1. Verificar se Flow182 está rodando
Write-Host "[1] Verificando Flow182..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "$baseUrl/" -Method GET -UseBasicParsing -TimeoutSec 5
    Write-Host "✅ Flow182 está online" -ForegroundColor Green
} catch {
    Write-Host "❌ Flow182 não está respondendo em $baseUrl" -ForegroundColor Red
    Write-Host "   Execute: npm run dev" -ForegroundColor Yellow
    exit 1
}

# 2. Verificar se Harness está rodando
Write-Host "`n[2] Verificando Harness..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "$harnessUrl/api/v1/user" -Method GET -UseBasicParsing -TimeoutSec 5 -SkipHttpErrorCheck
    if ($response.StatusCode -eq 401 -or $response.StatusCode -eq 200) {
        Write-Host "✅ Harness está online" -ForegroundColor Green
    } else {
        throw "Unexpected status code"
    }
} catch {
    Write-Host "⚠️  Harness não está respondendo em $harnessUrl" -ForegroundColor Yellow
    Write-Host "   Para iniciar: docker-compose up harness" -ForegroundColor Yellow
    Write-Host "   Continuando teste dos endpoints..." -ForegroundColor Gray
}

# 3. Verificar endpoint de webhook do Harness
Write-Host "`n[3] Testando webhook endpoint..." -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/api/webhooks/harness" -Method GET -UseBasicParsing
    Write-Host "✅ Webhook endpoint está ativo" -ForegroundColor Green
    Write-Host "   Service: $($response.service)" -ForegroundColor Gray
    Write-Host "   Status: $($response.status)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Webhook endpoint falhou" -ForegroundColor Red
    Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Red
}

# 4. Testar estrutura do banco de dados
Write-Host "`n[4] Verificando schema do banco..." -ForegroundColor Yellow
$env:DATABASE_URL = "postgresql://postgres:changeit@localhost:5432/flow182"
try {
    $result = psql $env:DATABASE_URL -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'deployments';"
    if ($result.Trim() -eq "1") {
        Write-Host "✅ Tabela deployments existe" -ForegroundColor Green
        
        # Verificar colunas
        $columns = psql $env:DATABASE_URL -t -c "SELECT column_name FROM information_schema.columns WHERE table_name = 'deployments' ORDER BY ordinal_position;"
        Write-Host "   Colunas: $($columns -join ', ')" -ForegroundColor Gray
    } else {
        Write-Host "❌ Tabela deployments não encontrada" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Erro ao verificar banco de dados" -ForegroundColor Red
    Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Red
}

# 5. Verificar variáveis de ambiente
Write-Host "`n[5] Verificando configuração..." -ForegroundColor Yellow
$envFile = Get-Content .env.local -Raw
if ($envFile -match "HARNESS_URL") {
    Write-Host "✅ HARNESS_URL configurado" -ForegroundColor Green
} else {
    Write-Host "❌ HARNESS_URL não configurado em .env.local" -ForegroundColor Red
}
if ($envFile -match "HARNESS_ADMIN_EMAIL") {
    Write-Host "✅ HARNESS_ADMIN_EMAIL configurado" -ForegroundColor Green
} else {
    Write-Host "❌ HARNESS_ADMIN_EMAIL não configurado em .env.local" -ForegroundColor Red
}
if ($envFile -match "N8N_URL") {
    Write-Host "✅ N8N_URL configurado" -ForegroundColor Green
} else {
    Write-Host "❌ N8N_URL não configurado em .env.local" -ForegroundColor Red
}

# 6. Listar endpoints disponíveis
Write-Host "`n[6] Endpoints de Deploy disponíveis:" -ForegroundColor Yellow
Write-Host "   POST $baseUrl/api/deploy/[projectId]  - Criar/atualizar deployment" -ForegroundColor Cyan
Write-Host "   GET  $baseUrl/api/deploy/[projectId]  - Listar deployments" -ForegroundColor Cyan
Write-Host "   POST $baseUrl/api/webhooks/harness    - Receber webhooks" -ForegroundColor Cyan
Write-Host "   GET  $baseUrl/api/webhooks/harness    - Health check" -ForegroundColor Cyan

# 7. Verificar arquivos criados
Write-Host "`n[7] Verificando arquivos criados:" -ForegroundColor Yellow
$files = @(
    "src/infra/harness.ts",
    "src/infra/n8n-credentials.ts",
    "src/modules/deployment/index.ts",
    "src/app/api/deploy/[projectId]/route.ts",
    "src/app/api/webhooks/harness/route.ts"
)

foreach ($file in $files) {
    if (Test-Path $file) {
        $size = (Get-Item $file).Length
        Write-Host "   ✅ $file ($size bytes)" -ForegroundColor Green
    } else {
        Write-Host "   ❌ $file (não encontrado)" -ForegroundColor Red
    }
}

# Resumo
Write-Host "`n===================================" -ForegroundColor Cyan
Write-Host "Resumo da Integração" -ForegroundColor Cyan
Write-Host "===================================`n" -ForegroundColor Cyan

Write-Host "✅ Funcionalidades implementadas:" -ForegroundColor Green
Write-Host "   • Cliente Harness (src/infra/harness.ts)" -ForegroundColor Gray
Write-Host "   • Cliente n8n Credentials (src/infra/n8n-credentials.ts)" -ForegroundColor Gray
Write-Host "   • Serviço de Deployment (src/modules/deployment/)" -ForegroundColor Gray
Write-Host "   • API de Deploy (/api/deploy/:projectId)" -ForegroundColor Gray
Write-Host "   • Webhook Handler (/api/webhooks/harness)" -ForegroundColor Gray
Write-Host "   • Tabela deployments no PostgreSQL" -ForegroundColor Gray

Write-Host "`n📋 Próximos passos:" -ForegroundColor Yellow
Write-Host "   1. Iniciar Harness: docker-compose up harness" -ForegroundColor Gray
Write-Host "   2. Acessar Harness: http://localhost:3000" -ForegroundColor Gray
Write-Host "   3. Criar projeto no Flow182 e testar deploy" -ForegroundColor Gray
Write-Host "   4. Configurar webhook no Harness para: $baseUrl/api/webhooks/harness" -ForegroundColor Gray

Write-Host "`n" -ForegroundColor Gray
