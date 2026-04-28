# QA Orchestrator

Roda os 8 prompts de QA (exploração → quebra → arquitetura → V2 → priorização) em sequência, alimentando o Copilot um prompt por vez.

## Por quê

O Copilot é stateless por turn — ele não monitora a si mesmo. Esse script é o **loop externo** que injeta os prompts um a um.

## Modos

> Compatível com Windows PowerShell 5.1 e PowerShell 7+. Use `powershell` (5.1) ou `pwsh` (7+).

### Manual (default)

Você responde `s/n/r/j/q` entre fases.

```powershell
powershell -File tools/qa-orchestrator/run.ps1 -Project flow182
```

### Auto (`-Auto`)

O script anexa em cada prompt uma **instrução de controle**: "quando você terminar de verdade, crie o arquivo `state/phase-<id>-<projeto>.done`". O script fica observando o diretório `state/` e avança sozinho quando o sentinel aparece.

```powershell
powershell -File tools/qa-orchestrator/run.ps1 -Project flow182 -Auto
powershell -File tools/qa-orchestrator/run.ps1 -Project flow182 -Auto -TimeoutMin 20
powershell -File tools/qa-orchestrator/run.ps1 -Project platform -Auto -StartAt 5
```

Durante a espera você ainda pode apertar:

| Tecla | Ação |
|---|---|
| `s` | forçar avanço (pular o sentinel) |
| `n` | recopia o prompt da fase (refazer) |
| `r` | copia prompt de revalidação (auditoria item-a-item) |
| `q` | sair |

## Como o auto funciona

1. Script copia `prompt + instrução de controle` pro clipboard.
2. Você cola no Copilot.
3. Copilot executa, e ao final roda algo tipo:
   ```powershell
   New-Item -ItemType File -Force -Path "...\state\phase-1-flow182.done" -Value "done 1 flow182`n"
   ```
4. Script detecta o arquivo e avança pra próxima fase automaticamente.

> **Atenção:** isso só funciona se o agente **respeitar** a instrução. Use `r` (revalidar) se desconfiar que ele criou o sentinel sem realmente entregar tudo.

## Editar prompts

[`prompts.json`](prompts.json) — cada item tem `id`, `name`, `prompt`. Adicione/remova fases livremente.

## Outputs

- `qa-runs/<timestamp>-<projeto>.log` — auditoria de decisões.
- `state/phase-<id>-<projeto>.done` — sentinels (limpos no início de cada run do projeto).

## Recomendação de uso

Rodar 1× por projeto: `insta`, `flow`, `platform`, `painel-admin`. Saída final = 4 backlogs V2 priorizados (entrega da fase 8 de cada run).

## Parâmetros

| Param | Tipo | Default | Descrição |
|---|---|---|---|
| `-Project` | string | **(obrigatório)** | nome curto: insta\|flow\|platform\|painel-admin |
| `-Auto` | switch | off | injeta instrução sentinel + observa state/ |
| `-TimeoutMin` | int | 10 | timeout por fase no Auto (0 = sem) |
| `-PromptsFile` | string | `./prompts.json` | caminho alternativo |
| `-StartAt` | int | 1 | retomar a partir da fase N |
