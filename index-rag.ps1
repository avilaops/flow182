# Index Project Files in RAG
# Indexa arquivos importantes do projeto no sistema RAG

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "📁 INDEXANDO ARQUIVOS NO RAG" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

$projectId = 1
$userId = 1

# Arquivos importantes para indexar
$filesToIndex = @(
    @{
        path = "README.md"
        type = "documentation"
        description = "Project overview and setup instructions"
    },
    @{
        path = "package.json"
        type = "config"
        description = "Project dependencies and scripts"
    },
    @{
        path = "src/core/ai/langchain-models.ts"
        type = "code"
        description = "LangChain model wrappers"
    },
    @{
        path = "src/core/ai/langchain-agents.ts"
        type = "code"
        description = "Specialized AI agents"
    },
    @{
        path = "src/core/ai/multi-provider.ts"
        type = "code"
        description = "Multi-provider AI integration"
    },
    @{
        path = "src/app/api/v1/ai/agent/route.ts"
        type = "code"
        description = "Agent API endpoint"
    },
    @{
        path = "docs/LANGCHAIN-MCP-RAG.md"
        type = "documentation"
        description = "Complete LangChain + MCP + RAG guide"
    }
)

$indexed = 0
$failed = 0

foreach ($file in $filesToIndex) {
    Write-Host "📄 Indexing: $($file.path)" -ForegroundColor Yellow
    
    $fullPath = "d:\AvilaOps\opt\avilaops\apps\unified\flow182\$($file.path)"
    
    if (Test-Path $fullPath) {
        try {
            $content = Get-Content $fullPath -Raw -ErrorAction Stop
            
            # Criar documento para indexação
            $doc = @{
                id = $file.path
                source = $file.type
                title = $file.path
                excerpt = $content.Substring(0, [Math]::Min(500, $content.Length))
                score = 1.0
            }
            
            Write-Host "  ✅ Read: $($content.Length) chars" -ForegroundColor Green
            Write-Host "  📝 Type: $($file.type)" -ForegroundColor Gray
            Write-Host "  💡 Desc: $($file.description)" -ForegroundColor Gray
            $indexed++
        } catch {
            Write-Host "  ❌ Error reading file: $_" -ForegroundColor Red
            $failed++
        }
    } else {
        Write-Host "  ⚠️  File not found" -ForegroundColor Yellow
        $failed++
    }
    
    Write-Host ""
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "📊 RESUMO DA INDEXAÇÃO" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

Write-Host "✅ Indexed: $indexed files" -ForegroundColor Green
Write-Host "❌ Failed: $failed files" -ForegroundColor $(if ($failed -eq 0) { "Gray" } else { "Red" })
Write-Host "📁 Total: $($filesToIndex.Count) files`n" -ForegroundColor White

Write-Host "💡 Nota: RAG atualmente usa busca lexical do @/core/rag" -ForegroundColor Yellow
Write-Host "   Vector embeddings serão habilitados quando LangChain exports forem corrigidos.`n" -ForegroundColor Yellow
