# Index All Important Files for RAG
# Indexa todos os arquivos TypeScript importantes do projeto

$baseUrl = "http://localhost:3183/api/v1/ai/rag"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "📚 INDEXAÇÃO COMPLETA DE ARQUIVOS RAG" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Arquivos para indexar
$filesToIndex = @(
    # Core AI Files
    "src/core/ai/langchain-models.ts",
    "src/core/ai/langchain-agents.ts",
    "src/core/ai/langchain-chains.ts",
    "src/core/ai/langchain-tools.ts",
    "src/core/ai/enhanced-rag.ts",
    "src/core/ai/multi-provider.ts",
    
    # API Routes
    "src/app/api/v1/ai/agent/route.ts",
    "src/app/api/v1/ai/generate/route.ts",
    "src/app/api/v1/ai/chat/route.ts",
    
    # Core Modules
    "src/core/workflow.ts",
    "src/core/executor.ts",
    "src/core/model-comparison.ts",
    
    # Documentation
    "docs/LANGCHAIN-MCP-RAG.md",
    "QUICKSTART-AGENTS.md",
    "README.md",
    
    # Config
    "package.json",
    "tsconfig.json",
    "next.config.js"
)

$successCount = 0
$failCount = 0
$totalSize = 0

foreach ($file in $filesToIndex) {
    if (Test-Path $file) {
        $fileSize = (Get-Item $file).Length
        $totalSize += $fileSize
        
        Write-Host "📄 Indexando: $file ($([math]::Round($fileSize/1024, 1)) KB)..." -ForegroundColor Yellow -NoNewline
        
        try {
            $content = Get-Content $file -Raw -Encoding UTF8
            
            $body = @{
                filePath = $file
                content = $content
            } | ConvertTo-Json -Depth 10
            
            $response = Invoke-RestMethod -Uri "$baseUrl/index" -Method POST -Body $body -ContentType "application/json; charset=utf-8"
            
            if ($response.success) {
                Write-Host " ✅ OK" -ForegroundColor Green
                $successCount++
            } else {
                Write-Host " ❌ Falhou" -ForegroundColor Red
                $failCount++
            }
        } catch {
            Write-Host " ❌ Erro: $_" -ForegroundColor Red
            $failCount++
        }
        
        Start-Sleep -Milliseconds 500
    } else {
        Write-Host "⚠️  Arquivo não encontrado: $file" -ForegroundColor DarkYellow
        $failCount++
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "📊 RESUMO DA INDEXAÇÃO" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "✅ Sucesso:      $successCount/$($filesToIndex.Count)" -ForegroundColor Green
Write-Host "❌ Falhas:       $failCount" -ForegroundColor Red
Write-Host "📦 Total:        $([math]::Round($totalSize/1024, 1)) KB indexados" -ForegroundColor Cyan
Write-Host ""

# Verificar quantos documentos estão indexados
try {
    $stats = Invoke-RestMethod -Uri "$baseUrl/stats" -Method GET
    Write-Host "📚 Total de documentos no RAG: $($stats.totalDocuments)" -ForegroundColor Cyan
    Write-Host "📊 Total de chunks: $($stats.totalChunks)" -ForegroundColor Cyan
} catch {
    Write-Host "⚠️  Não foi possível obter estatísticas do RAG" -ForegroundColor DarkYellow
}

Write-Host ""
Write-Host "✅ Indexação completa!" -ForegroundColor Green
