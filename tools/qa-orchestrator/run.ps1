<#
.SYNOPSIS
  QA Orchestrator — alimenta o Copilot com 8 prompts de QA, um por vez.

.DESCRIPTION
  Loop externo stateless-aware: copia cada prompt para o clipboard, espera
  você colar no Copilot, e avança quando você confirmar (modo manual) ou
  quando o agente criar um arquivo sentinel (modo -Auto).

.PARAMETER Project
  Nome curto do projeto sendo auditado: insta | flow | platform | painel-admin

.PARAMETER Auto
  Anexa instrução de controle ao prompt e fica observando ./state/.

.PARAMETER TimeoutMin
  Timeout (min) por fase no modo Auto. Default 10. 0 = sem timeout.

.PARAMETER PromptsFile
  Caminho para prompts.json. Default: ./prompts.json ao lado do script.

.PARAMETER StartAt
  ID da fase inicial (1..8). Default: 1.

.EXAMPLE
  pwsh tools/qa-orchestrator/run.ps1 -Project flow182
  pwsh tools/qa-orchestrator/run.ps1 -Project flow182 -Auto -TimeoutMin 20
  pwsh tools/qa-orchestrator/run.ps1 -Project platform -Auto -StartAt 5
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)]
  [string] $Project,

  [switch] $Auto,

  [int] $TimeoutMin = 10,

  [string] $PromptsFile,

  [ValidateRange(1, 99)]
  [int] $StartAt = 1
)

$ErrorActionPreference = 'Stop'

# ---------- paths ----------
$root      = Split-Path -Parent $MyInvocation.MyCommand.Path
$stateDir  = Join-Path $root 'state'
$runsDir   = Join-Path $root 'qa-runs'
if (-not $PromptsFile) { $PromptsFile = Join-Path $root 'prompts.json' }

New-Item -ItemType Directory -Force -Path $stateDir, $runsDir | Out-Null

if (-not (Test-Path $PromptsFile)) {
  throw "prompts.json não encontrado em $PromptsFile"
}

$phases = Get-Content $PromptsFile -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not $phases -or $phases.Count -eq 0) {
  throw "prompts.json vazio."
}

$timestamp = (Get-Date).ToString('yyyyMMdd-HHmmss')
$logFile   = Join-Path $runsDir "$timestamp-$Project.log"

function Write-Log {
  param([string] $Message, [string] $Level = 'INFO')
  $line = "[{0}] [{1}] {2}" -f (Get-Date -Format 'HH:mm:ss'), $Level, $Message
  Add-Content -Path $logFile -Value $line -Encoding UTF8
  $color = switch ($Level) {
    'ERROR' { 'Red' }
    'WARN'  { 'Yellow' }
    'OK'    { 'Green' }
    'STEP'  { 'Cyan' }
    default { 'Gray' }
  }
  Write-Host $line -ForegroundColor $color
}

function Set-Clip {
  param([Parameter(Mandatory)][string] $Text)
  Set-Clipboard -Value $Text
}

function Get-SentinelPath {
  param([int] $PhaseId)
  Join-Path $stateDir "phase-$PhaseId-$Project.done"
}

function Build-ControlInstruction {
  param([int] $PhaseId, [string] $PhaseName)
  $sentinel = Get-SentinelPath -PhaseId $PhaseId
  # Escapa backticks/quotes para colar limpo
  $sentinelEsc = $sentinel.Replace('`', '``').Replace('"', '`"')
  @"

---
**[QA Orchestrator — instrução de controle]**

Esta é a fase **$PhaseId — $PhaseName** do projeto **$Project**.

Quando você tiver REALMENTE terminado de entregar tudo (relatório salvo,
achados verificados, próximos passos claros), execute exatamente:

``````powershell
New-Item -ItemType File -Force -Path "$sentinelEsc" -Value "done $PhaseId $Project`n" | Out-Null
``````

Não crie esse arquivo se você ainda está pesquisando, se a entrega ficou
parcial ou se você não está confiante. O orquestrador externo está
observando esse sentinel para avançar para a próxima fase.
"@
}

function Build-RevalidationPrompt {
  param([int] $PhaseId, [string] $PhaseName, [string] $OriginalPrompt)
  @"
**[QA Orchestrator — revalidação fase $PhaseId / $Project]**

Você acabou de entregar a fase **$PhaseId — $PhaseName**. Antes de seguir,
audite seu próprio trabalho item por item.

Para cada achado/linha do seu relatório:
1. Aponte o arquivo/linha do código que comprova o achado (ou marque como "inferido — sem evidência direta").
2. Se o achado for um bug, descreva os passos exatos para reproduzir agora.
3. Marque "verificado", "inferido", ou "removido" (se você não consegue defender).

Entregue uma tabela de auditoria + a versão revisada do relatório (sem itens "removido").

Prompt original da fase, para referência:

---
$OriginalPrompt
---
"@
}

function Wait-ForSentinelOrKey {
  param(
    [Parameter(Mandatory)][string] $SentinelPath,
    [int] $TimeoutMinutes = 10
  )
  # Retorna: 'sentinel' | 's' | 'n' | 'r' | 'q' | 'timeout'
  $deadline = if ($TimeoutMinutes -gt 0) { (Get-Date).AddMinutes($TimeoutMinutes) } else { [datetime]::MaxValue }
  Write-Host ""
  Write-Host "  → aguardando sentinel: $SentinelPath" -ForegroundColor DarkGray
  Write-Host "  teclas: [s]kip | [n]ovo (recopia) | [r]evalidar | [q]uit" -ForegroundColor DarkGray
  if ($TimeoutMinutes -gt 0) {
    Write-Host "  timeout: $TimeoutMinutes min" -ForegroundColor DarkGray
  }
  while ($true) {
    if (Test-Path $SentinelPath) { return 'sentinel' }
    if ((Get-Date) -gt $deadline) { return 'timeout' }
    if ([Console]::KeyAvailable) {
      $k = [Console]::ReadKey($true)
      $ch = [string]::Concat($k.KeyChar).ToLowerInvariant()
      if ('s','n','r','q' -contains $ch) { return $ch }
    }
    Start-Sleep -Milliseconds 400
  }
}

function Read-ManualChoice {
  Write-Host ""
  $choice = Read-Host "  [s]eguir | [n]ovo (recopia) | [r]evalidar | [j]ump (proxima fase) | [q]uit"
  if ($null -eq $choice) { return '' }
  return $choice.Trim().ToLowerInvariant()
}

# ---------- limpeza de sentinels do projeto ----------
$existing = Get-ChildItem -Path $stateDir -Filter "phase-*-$Project.done" -ErrorAction SilentlyContinue
if ($existing) {
  Remove-Item $existing.FullName -Force
  Write-Log "Removidos $($existing.Count) sentinels antigos de $Project" 'WARN'
}

# ---------- header ----------
Write-Host ""
Write-Host "════════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "  QA Orchestrator — projeto: $Project" -ForegroundColor Cyan
Write-Host "  modo: $(if ($Auto) { 'AUTO (sentinel)' } else { 'MANUAL' })" -ForegroundColor Cyan
Write-Host "  fases: $($phases.Count) | iniciando em: $StartAt" -ForegroundColor Cyan
Write-Host "  log: $logFile" -ForegroundColor Cyan
Write-Host "════════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Log "RUN START project=$Project auto=$Auto timeoutMin=$TimeoutMin startAt=$StartAt phases=$($phases.Count)"

# ---------- loop ----------
$idx = 0
while ($idx -lt $phases.Count) {
  $phase = $phases[$idx]
  if ($phase.id -lt $StartAt) { $idx++; continue }

  $sentinel = Get-SentinelPath -PhaseId $phase.id
  if (Test-Path $sentinel) { Remove-Item $sentinel -Force }

  Write-Host ""
  Write-Host "──── FASE $($phase.id) — $($phase.name) ────" -ForegroundColor Magenta
  Write-Log "STEP fase=$($phase.id) nome=$($phase.name)" 'STEP'

  # monta prompt
  $body = $phase.prompt
  if ($Auto) {
    $body += [Environment]::NewLine + (Build-ControlInstruction -PhaseId $phase.id -PhaseName $phase.name)
  }

  Set-Clip -Text $body
  Write-Host "  ✓ prompt copiado para o clipboard ($($body.Length) chars)" -ForegroundColor Green
  Write-Host "  → cole no Copilot agora." -ForegroundColor Yellow
  Write-Log "COPIED phase=$($phase.id) chars=$($body.Length)" 'OK'

  # decisão
  $decision = $null
  if ($Auto) {
    $r = Wait-ForSentinelOrKey -SentinelPath $sentinel -TimeoutMinutes $TimeoutMin
    switch ($r) {
      'sentinel' { Write-Log "SENTINEL detectado fase=$($phase.id)" 'OK';     $decision = 's' }
      'timeout'  { Write-Log "TIMEOUT fase=$($phase.id)" 'WARN'
                   Write-Host "  ⚠ timeout. [s]eguir | [n]ovo | [r]evalidar | [q]uit" -ForegroundColor Yellow
                   $decision = Read-ManualChoice }
      default    { $decision = $r; Write-Log "TECLA=$decision fase=$($phase.id)" 'INFO' }
    }
  } else {
    $decision = Read-ManualChoice
  }

  switch ($decision) {
    's' { Write-Log "AVANCAR fase=$($phase.id)" 'OK';  $idx++ }
    'j' { Write-Log "JUMP fase=$($phase.id)" 'WARN'; $idx++ }
    'n' { Write-Log "REPETIR fase=$($phase.id)" 'WARN'  
          # idx fica igual; loop recopia o prompt
        }
    'r' {
      $reval = Build-RevalidationPrompt -PhaseId $phase.id -PhaseName $phase.name -OriginalPrompt $phase.prompt
      Set-Clip -Text $reval
      Write-Host "  ✓ prompt de REVALIDAÇÃO copiado ($($reval.Length) chars)" -ForegroundColor Green
      Write-Log "REVALIDAR fase=$($phase.id) chars=$($reval.Length)" 'WARN'
      # idx fica igual; próximo loop espera nova decisão
      if ($Auto) {
        # força modo manual nessa rodada — sentinel já foi consumido
        $r2 = Wait-ForSentinelOrKey -SentinelPath $sentinel -TimeoutMinutes $TimeoutMin
        if ($r2 -eq 'sentinel') { Write-Log "SENTINEL pós-revalidação fase=$($phase.id)" 'OK'; $idx++ }
        else { Write-Log "Pós-revalidação tecla=$r2 fase=$($phase.id)" 'INFO' }
      }
    }
    'q' { Write-Log "QUIT fase=$($phase.id)" 'WARN'; Write-Host "  saindo." -ForegroundColor Yellow; return }
    default { Write-Host "  decisão inválida ('$decision'). Repetindo." -ForegroundColor Red }
  }
}

Write-Host ""
Write-Host "════════════════════════════════════════════════════════" -ForegroundColor Green
Write-Host "  RUN COMPLETO — projeto $Project" -ForegroundColor Green
Write-Host "  log: $logFile" -ForegroundColor Green
Write-Host "════════════════════════════════════════════════════════" -ForegroundColor Green
Write-Log "RUN END project=$Project" 'OK'
