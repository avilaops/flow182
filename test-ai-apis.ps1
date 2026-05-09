#!/usr/bin/env pwsh
# Script de teste para APIs de IA do Flow182
# Uso: .\test-ai-apis.ps1

Write-Host "=== Teste de APIs de IA do Flow182 ===" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "http://localhost:3183"
$errors = @()

# ============================================================================
# 1. Verificar se Flow182 está rodando
# ============================================================================

Write-Host "[1/6] Verificando Flow182..." -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/api/health" -TimeoutSec 5 -ErrorAction Stop
    Write-Host "✅ Flow182 rodando" -ForegroundColor Green
} catch {
    Write-Host "❌ Flow182 não está rodando!" -ForegroundColor Red
    Write-Host "   Execute: npm run dev" -ForegroundColor Gray
    exit 1
}

# ============================================================================
# 2. Verificar provedores disponíveis
# ============================================================================

Write-Host "`n[2/6] Verificando provedores de IA..." -ForegroundColor Yellow
try {
    $providers = Invoke-RestMethod -Uri "$baseUrl/api/v1/ai/generate" -Method GET
    
    if ($providers.success) {
        Write-Host "✅ Provedores disponíveis: $($providers.providers.available -join ', ')" -ForegroundColor Green
        Write-Host "   Total: $($providers.providers.total)" -ForegroundColor Gray
        
        # Mostrar configuração
        $config = $providers.configuration
        Write-Host "`n   Configuração:" -ForegroundColor Gray
        Write-Host "   - Ollama: $(if($config.ollama){'✅'}else{'❌'})" -ForegroundColor Gray
        Write-Host "   - Groq: $(if($config.groq){'✅'}else{'❌'})" -ForegroundColor Gray
        Write-Host "   - Gemini: $(if($config.gemini){'✅'}else{'❌'})" -ForegroundColor Gray
        Write-Host "   - DeepSeek: $(if($config.deepseek){'✅'}else{'❌'})" -ForegroundColor Gray
        Write-Host "   - Stable Diffusion: $(if($config.stableDiffusion){'✅'}else{'❌'})" -ForegroundColor Gray
    } else {
        Write-Host "⚠️ Nenhum provedor disponível" -ForegroundColor Yellow
        $errors += "Nenhum provedor de IA configurado"
    }
} catch {
    Write-Host "❌ Erro ao verificar provedores: $($_.Exception.Message)" -ForegroundColor Red
    $errors += "Erro ao verificar provedores"
}

# ============================================================================
# 3. Testar geração com auto-fallback
# ============================================================================

Write-Host "`n[3/6] Testando geração automática (fallback)..." -ForegroundColor Yellow
try {
    $body = @{
        prompt = "Write a hello world function in TypeScript"
        provider = "auto"
    } | ConvertTo-Json

    $result = Invoke-RestMethod -Uri "$baseUrl/api/v1/ai/generate" `
        -Method POST `
        -Body $body `
        -ContentType "application/json" `
        -TimeoutSec 30

    if ($result.success) {
        Write-Host "✅ Geração bem-sucedida com: $($result.provider)" -ForegroundColor Green
        Write-Host "   Tokens: $($result.tokensUsed)" -ForegroundColor Gray
        Write-Host "   Preview: $($result.result.Substring(0, [Math]::Min(100, $result.result.Length)))..." -ForegroundColor Gray
    } else {
        Write-Host "❌ Falha na geração" -ForegroundColor Red
        $errors += "Falha na geração automática"
    }
} catch {
    Write-Host "❌ Erro: $($_.Exception.Message)" -ForegroundColor Red
    $errors += "Erro na geração automática"
}

# ============================================================================
# 4. Testar Ollama especificamente
# ============================================================================

Write-Host "`n[4/6] Testando Ollama (local)..." -ForegroundColor Yellow
try {
    # Primeiro verificar se Ollama está rodando
    $ollamaRunning = $false
    try {
        $ollamaCheck = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 3
        $ollamaRunning = $true
    } catch {
        Write-Host "⚠️ Ollama não está rodando" -ForegroundColor Yellow
    }

    if ($ollamaRunning) {
        $body = @{
            prompt = "Hello, world!"
            provider = "ollama"
        } | ConvertTo-Json

        $result = Invoke-RestMethod -Uri "$baseUrl/api/v1/ai/generate" `
            -Method POST `
            -Body $body `
            -ContentType "application/json" `
            -TimeoutSec 30

        if ($result.success) {
            Write-Host "✅ Ollama funcionando" -ForegroundColor Green
            Write-Host "   Modelo: llama3.2:1b" -ForegroundColor Gray
        } else {
            Write-Host "❌ Ollama configurado mas com erro" -ForegroundColor Red
            $errors += "Erro ao usar Ollama"
        }
    } else {
        Write-Host "⚠️ Ollama offline (teste pulado)" -ForegroundColor Yellow
    }
} catch {
    Write-Host "❌ Erro: $($_.Exception.Message)" -ForegroundColor Red
}

# ============================================================================
# 5. Testar Stable Diffusion (se disponível)
# ============================================================================

Write-Host "`n[5/6] Verificando Stable Diffusion..." -ForegroundColor Yellow
try {
    $sdStatus = Invoke-RestMethod -Uri "$baseUrl/api/v1/ai/image" -Method GET -TimeoutSec 5

    if ($sdStatus.status -eq "online") {
        Write-Host "✅ Stable Diffusion rodando" -ForegroundColor Green
        Write-Host "   URL: $($sdStatus.url)" -ForegroundColor Gray
        Write-Host "   Modelos: $($sdStatus.models)" -ForegroundColor Gray

        # Testar geração (OPCIONAL - descomente se quiser testar geração real)
        # Write-Host "`n   Testando geração de imagem..." -ForegroundColor Gray
        # $imgBody = @{
        #     prompt = "test image"
        #     width = 256
        #     height = 256
        #     steps = 5
        # } | ConvertTo-Json
        # $imgResult = Invoke-RestMethod -Uri "$baseUrl/api/v1/ai/image" `
        #     -Method POST `
        #     -Body $imgBody `
        #     -ContentType "application/json" `
        #     -TimeoutSec 120
        # if ($imgResult.success) {
        #     Write-Host "   ✅ Imagem gerada em $($imgResult.metadata.generationTime)" -ForegroundColor Green
        # }
    } else {
        Write-Host "⚠️ Stable Diffusion offline" -ForegroundColor Yellow
        Write-Host "   Para iniciar: cd ..\stable-diffusion; .\webui-user.bat" -ForegroundColor Gray
    }
} catch {
    Write-Host "⚠️ Stable Diffusion não disponível" -ForegroundColor Yellow
}

# ============================================================================
# 6. Testar rate limiting
# ============================================================================

Write-Host "`n[6/6] Testando rate limiting..." -ForegroundColor Yellow
try {
    $rateLimitHit = $false
    for ($i = 1; $i -le 35; $i++) {
        try {
            $body = @{ prompt = "test $i"; provider = "auto" } | ConvertTo-Json
            $null = Invoke-RestMethod -Uri "$baseUrl/api/v1/ai/generate" `
                -Method POST `
                -Body $body `
                -ContentType "application/json" `
                -TimeoutSec 5 `
                -ErrorAction Stop
        } catch {
            if ($_.Exception.Response.StatusCode -eq 429) {
                $rateLimitHit = $true
                Write-Host "✅ Rate limiting funcionando (atingido após $i requests)" -ForegroundColor Green
                break
            }
        }
    }
    
    if (-not $rateLimitHit) {
        Write-Host "⚠️ Rate limiting não foi atingido (limite: 30/min)" -ForegroundColor Yellow
    }
} catch {
    Write-Host "⚠️ Erro ao testar rate limiting" -ForegroundColor Yellow
}

# ============================================================================
# RESUMO
# ============================================================================

Write-Host "`n=== RESUMO ===" -ForegroundColor Cyan

if ($errors.Count -eq 0) {
    Write-Host "✅ Todos os testes passaram!" -ForegroundColor Green
    Write-Host ""
    Write-Host "APIs disponíveis:" -ForegroundColor White
    Write-Host "  POST http://localhost:3183/api/v1/ai/generate" -ForegroundColor Gray
    Write-Host "  GET  http://localhost:3183/api/v1/ai/generate" -ForegroundColor Gray
    Write-Host "  POST http://localhost:3183/api/v1/ai/image" -ForegroundColor Gray
    Write-Host "  GET  http://localhost:3183/api/v1/ai/image" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Próximos passos:" -ForegroundColor White
    Write-Host "  1. Obter API keys gratuitas (ver docs/n8n-ai-setup.md)" -ForegroundColor Gray
    Write-Host "  2. Adicionar keys no .env.local" -ForegroundColor Gray
    Write-Host "  3. Importar workflow n8n (docs/n8n-workflow-ai-template.json)" -ForegroundColor Gray
} else {
    Write-Host "❌ Alguns testes falharam:" -ForegroundColor Red
    foreach ($error in $errors) {
        Write-Host "   - $error" -ForegroundColor Red
    }
    Write-Host ""
    Write-Host "Consulte: docs/AI-QUICKSTART.md" -ForegroundColor Yellow
}

Write-Host ""
