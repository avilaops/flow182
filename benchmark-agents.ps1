# Performance Benchmark - Agents
# Compara performance entre diferentes providers e modelos

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "⚡ BENCHMARK DE PERFORMANCE - AGENTS" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

$baseUrl = "http://localhost:3183/api/v1/ai/agent"
$simpleTask = "Say hello in one sentence"

# Teste rápido com task simples
Write-Host "📊 Testando com task simples: '$simpleTask'`n" -ForegroundColor Yellow

function Benchmark-Agent {
    param(
        [string]$Type,
        [int]$Iterations = 3
    )
    
    Write-Host "🔬 Benchmarking $Type Agent ($Iterations iterations)..." -ForegroundColor Cyan
    
    $durations = @()
    $failures = 0
    
    for ($i = 1; $i -le $Iterations; $i++) {
        Write-Host "  Run $i/$Iterations..." -NoNewline
        
        $body = @{
            agentType = $Type
            task = $simpleTask
            projectId = 1
            userId = 1
        } | ConvertTo-Json
        
        $startTime = Get-Date
        
        try {
            $result = Invoke-RestMethod -Uri $baseUrl -Method POST `
                -Body $body -ContentType "application/json" -TimeoutSec 300
            
            $endTime = Get-Date
            $duration = ($endTime - $startTime).TotalSeconds
            
            if ($result.success) {
                $durations += $duration
                Write-Host " ✅ $([math]::Round($duration, 2))s" -ForegroundColor Green
            } else {
                $failures++
                Write-Host " ❌ Failed" -ForegroundColor Red
            }
        } catch {
            $failures++
            Write-Host " ❌ Error: $_" -ForegroundColor Red
        }
        
        # Pequena pausa entre requests
        Start-Sleep -Seconds 2
    }
    
    if ($durations.Count -gt 0) {
        $avg = ($durations | Measure-Object -Average).Average
        $min = ($durations | Measure-Object -Minimum).Minimum
        $max = ($durations | Measure-Object -Maximum).Maximum
        
        Write-Host "`n  📈 Statistics:" -ForegroundColor White
        Write-Host "     Average: $([math]::Round($avg, 2))s" -ForegroundColor Gray
        Write-Host "     Min:     $([math]::Round($min, 2))s" -ForegroundColor Gray
        Write-Host "     Max:     $([math]::Round($max, 2))s" -ForegroundColor Gray
        Write-Host "     Failures: $failures/$Iterations" -ForegroundColor $(if ($failures -eq 0) { "Gray" } else { "Red" })
        Write-Host ""
        
        return @{
            type = $Type
            avg = $avg
            min = $min
            max = $max
            failures = $failures
            iterations = $Iterations
        }
    } else {
        Write-Host "  ❌ All requests failed`n" -ForegroundColor Red
        return $null
    }
}

# Benchmark apenas General agent (mais rápido)
$generalBench = Benchmark-Agent -Type "general" -Iterations 3

# Resultados
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "📊 RESULTADOS DO BENCHMARK" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

if ($generalBench) {
    Write-Host "General Agent:" -ForegroundColor White
    Write-Host "  ⏱️  Average: $([math]::Round($generalBench.avg, 2))s" -ForegroundColor Cyan
    Write-Host "  🚀 Best:    $([math]::Round($generalBench.min, 2))s" -ForegroundColor Green
    Write-Host "  🐌 Worst:   $([math]::Round($generalBench.max, 2))s" -ForegroundColor Yellow
    
    # Análise
    Write-Host "`n💡 Análise:" -ForegroundColor Cyan
    
    if ($generalBench.avg -lt 30) {
        Write-Host "  ✅ Excelente! Performance muito boa." -ForegroundColor Green
    } elseif ($generalBench.avg -lt 60) {
        Write-Host "  ⚡ Boa performance para desenvolvimento." -ForegroundColor Yellow
    } elseif ($generalBench.avg -lt 120) {
        Write-Host "  ⚠️  Performance aceitável mas pode melhorar." -ForegroundColor Yellow
        Write-Host "     Considere:" -ForegroundColor Gray
        Write-Host "     - Usar modelo menor (se disponível)" -ForegroundColor Gray
        Write-Host "     - Usar Groq API (muito mais rápido)" -ForegroundColor Gray
        Write-Host "     - Reduzir num_predict em options" -ForegroundColor Gray
    } else {
        Write-Host "  ❌ Performance lenta. Recomendações:" -ForegroundColor Red
        Write-Host "     - Trocar para Groq API" -ForegroundColor Gray
        Write-Host "     - Usar Gemini (gratuito e rápido)" -ForegroundColor Gray
        Write-Host "     - Otimizar prompts" -ForegroundColor Gray
    }
    
    Write-Host ""
}

Write-Host "📝 Nota: Usando Ollama llama3.2:1b (local)" -ForegroundColor Gray
Write-Host "   Para melhor performance, considere Groq ou Gemini API`n" -ForegroundColor Gray
