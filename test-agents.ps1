# Test All LangChain Agents
# Testa os 6 agents especializados

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "🤖 TESTE COMPLETO DE AGENTS LANGCHAIN" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

$baseUrl = "http://localhost:3183/api/v1/ai/agent"
$projectId = 1
$userId = 1

# Função auxiliar para testar agent
function Test-Agent {
    param(
        [string]$Name,
        [string]$Type,
        [string]$Task,
        [string]$Icon
    )
    
    Write-Host "$Icon Testing $Name..." -ForegroundColor Yellow
    
    $body = @{
        agentType = $Type
        task = $Task
        projectId = $projectId
        userId = $userId
    } | ConvertTo-Json
    
    $startTime = Get-Date
    
    try {
        $result = Invoke-RestMethod -Uri $baseUrl -Method POST -Body $body -ContentType "application/json"
        $endTime = Get-Date
        $duration = ($endTime - $startTime).TotalSeconds
        
        if ($result.success) {
            Write-Host "  ✅ Success!" -ForegroundColor Green
            Write-Host "  ⏱️  Duration: $([math]::Round($duration, 2))s" -ForegroundColor Gray
            
            # Mostrar preview da resposta (primeiros 150 chars)
            $preview = $result.result.output.Substring(0, [Math]::Min(150, $result.result.output.Length))
            Write-Host "  📝 Response: $preview..." -ForegroundColor White
            Write-Host ""
            
            return @{
                success = $true
                duration = $duration
                output = $result.result.output
            }
        } else {
            Write-Host "  ❌ Failed" -ForegroundColor Red
            return @{ success = $false }
        }
    } catch {
        Write-Host "  ❌ Error: $_" -ForegroundColor Red
        return @{ success = $false }
    }
}

# 1. General Agent
$general = Test-Agent `
    -Name "General Agent" `
    -Type "general" `
    -Task "Explain what LangChain is in one sentence" `
    -Icon "🤖"

# 2. Code Review Agent
$codeReview = Test-Agent `
    -Name "Code Review Agent" `
    -Type "code_review" `
    -Task "Review: function sum(a, b) { return a + b }" `
    -Icon "🔍"

# 3. Debug Agent
$debug = Test-Agent `
    -Name "Debug Agent" `
    -Type "debug" `
    -Task "Why would this fail: const x = null; x.toString()" `
    -Icon "🐛"

# 4. Refactor Agent
$refactor = Test-Agent `
    -Name "Refactor Agent" `
    -Type "refactor" `
    -Task "Improve: for(var i=0; i<arr.length; i++) { console.log(arr[i]) }" `
    -Icon "♻️"

# 5. Documentation Agent
$documentation = Test-Agent `
    -Name "Documentation Agent" `
    -Type "documentation" `
    -Task "Generate JSDoc for: function greet(name) { return 'Hello ' + name }" `
    -Icon "📚"

# 6. RAG Agent
$rag = Test-Agent `
    -Name "RAG Agent" `
    -Type "rag" `
    -Task "What is this project about?" `
    -Icon "🧠"

# Resumo
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "📊 RESUMO DOS TESTES" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

$results = @(
    @{ name = "General"; result = $general },
    @{ name = "Code Review"; result = $codeReview },
    @{ name = "Debug"; result = $debug },
    @{ name = "Refactor"; result = $refactor },
    @{ name = "Documentation"; result = $documentation },
    @{ name = "RAG"; result = $rag }
)

$successCount = ($results | Where-Object { $_.result.success }).Count
$totalDuration = ($results | Where-Object { $_.result.success } | Measure-Object -Property { $_.result.duration } -Sum).Sum

foreach ($r in $results) {
    if ($r.result.success) {
        Write-Host "✅ $($r.name): $([math]::Round($r.result.duration, 2))s" -ForegroundColor Green
    } else {
        Write-Host "❌ $($r.name): Failed" -ForegroundColor Red
    }
}

Write-Host "`n📈 Success Rate: $successCount/6 ($([math]::Round($successCount/6*100, 0))%)" -ForegroundColor $(if ($successCount -eq 6) { "Green" } else { "Yellow" })
Write-Host "⏱️  Total Time: $([math]::Round($totalDuration, 2))s" -ForegroundColor Gray
Write-Host "⚡ Average Time: $([math]::Round($totalDuration/$successCount, 2))s per agent`n" -ForegroundColor Gray
