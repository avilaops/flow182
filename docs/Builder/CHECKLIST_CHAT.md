# CHECKLIST_CHAT — Checklist operacional do Orchestrator

> **Status:** spec canônica. Será importado pela Fase 04 (Orchestrator) como state machine.
> **Última revisão:** 27/abr/2026.

## Como ler

Cada fase do `CHAT_PLAYBOOK.md` (Discovery → Alignment → Design → Refinement → Generation → Validation) tem um checklist abaixo. O Orchestrator **bloqueia avanço** se algum item obrigatório estiver `[ ]`.

Marcadores:
- `[REQ]` obrigatório, bloqueia avanço.
- `[REC]` recomendado, gera warning mas não bloqueia.
- `[POS]` pós-condição, validado depois da fase.

---

## Fase 1 — Discovery

### Pré-condição
- `[REQ]` Prompt do usuário tem ≥1 frase descritiva (não-vazio).

### Durante
- `[REQ]` Extrair tentativa de **Intent & Goal**.
- `[REC]` Extrair tentativa de **Audience & Roles**.
- `[REC]` Extrair tentativa de **Core Flows**.
- `[REC]` Extrair **What NOT to Do**.
- `[REC]` Extrair **Design Preferences**.

### Pós-condição (gate p/ próxima fase)
- `[REQ]` Decisão tomada: **Alignment necessário** OU **pular para Design**.

---

## Fase 2 — Alignment

### Pré-condição
- `[REQ]` Pelo menos 1 sinal está faltando ou ambíguo.

### Durante
- `[REQ]` Perguntas são fechadas (opções) sempre que possível.
- `[REQ]` Total de perguntas ≤ 4 por turno.
- `[REQ]` Cada pergunta cobre **1 sinal específico** (não mistura).
- `[REQ]` Se pedido viola Stack Lock ou Connectors → **recusar** explicitamente nesta fase, não em Generation.
- `[REC]` Perguntas sugerem **default** marcado como recomendado.

### Pós-condição
- `[REQ]` Todos os sinais críticos estão preenchidos OU usuário aceitou os defaults.

---

## Fase 3 — Design (Plano)

### Pré-condição
- `[REQ]` Sinais de Discovery+Alignment estão completos.

### Durante (estrutura do Plan)
- `[REQ]` Seção **Intent & Goal** com 1 parágrafo.
- `[REQ]` Seção **Audience & Roles** com ≥1 permissão por role.
- `[REQ]` Seção **Core Flows** com ≥1 fluxo end-to-end por role.
- `[REQ]` Seção **What NOT to Do** com ≥1 item.
- `[REQ]` Seção **Technical Requirements** identifica:
  - `[REQ]` template base (1 dos 4)
  - `[REQ]` lista de entidades com campos-chave
  - `[REQ]` lista de blocos UI
  - `[REC]` integrações (apenas do kit curado)
- `[REQ]` Seção **Design Preferences** com paleta + mobile-first declarado.

### Padrão canônico (do transcript Saúde Pet)
- `[REQ]` Aplicar o **Padrão 1: Planning mode obrigatório** — pensar antes, não gerar.
- `[REQ]` Aplicar o **Padrão 5: Refusal explícito** — se algo do Plan viola governança, recusar agora.

### Pós-condição
- `[REQ]` Plan apresentado ao usuário em Markdown.
- `[REQ]` **Nenhum arquivo foi criado nesta fase.** ([REQ-DURO])
- `[REQ]` Pedir aprovação explícita ("Plan approved" ou similar).

---

## Fase 4 — Refinement

### Pré-condição
- `[REQ]` Plan apresentado E usuário pediu mudança.

### Durante
- `[REQ]` Editar **somente** as seções afetadas.
- `[REQ]` Manter as outras seções **bit-a-bit idênticas**.
- `[REQ]` Reapresentar Plan completo (não só o diff).
- `[REQ]` Pedir aprovação novamente.
- `[REQ]` Refinement count ≤ 3 antes de sugerir "vamos gerar e iterar via novo turno?" (anti-loop).

### Pós-condição
- `[REQ]` Usuário aprovou OU desistiu do Plan.

---

## Fase 5 — Generation

### Pré-condição
- `[REQ-DURO]` Plan **aprovado** explicitamente.
- `[REQ]` Template identificado e existe na lib.
- `[REQ]` Todos os blocos referenciados existem na library.

### Durante
- `[REQ]` Aplicar **Padrão 3: iteração incremental** — agrupar geração em levas paralelas independentes (entidades juntas, páginas juntas).
- `[REQ]` Aplicar **Padrão 6: reuso de blocos** — toda página é composição.
- `[REC]` Logar cada criação com formato `Escreveu <path>` ou `Editado <path>`.
- `[REQ]` **Nunca** criar bloco descartável inline. Se faltar bloco → parar e voltar para Alignment.
- `[REQ]` **Nunca** decidir stack divergente. Stack lock é absoluto.

### Anti-padrões a bloquear (do `ANTIPADROES.md`)
- `[REQ]` Bloquear `find_replace` cego sem ler arquivo antes (Antipadrão #1).
- `[REQ]` Bloquear renomear variável sem grep das referências (Antipadrão #3).
- `[REQ]` Bloquear duplicação de feature já existente (Antipadrão #4).
- `[REQ]` Bloquear troca parcial de paleta (Antipadrão #5).

### Pós-condição
- `[REQ]` Resumo final agrupado por área funcional.
- `[REQ]` Todas as rotas novas registradas em `pages.config.js`.

---

## Fase 6 — Validation

### Pré-condição
- `[REQ]` Generation terminou.

### Validação automática (CI)
- `[REQ]` JSX/TSX parseia em todo arquivo gerado.
- `[REQ]` Imports referenciados existem.
- `[REQ]` Referências de variáveis renomeadas estão atualizadas (grep).
- `[REQ]` `npm run check:fast` passa (typecheck + vitest).
- `[REC]` `npm run build` passa (Next build).
- `[REQ]` Lint passa.

### Validação semântica
- `[REQ]` Cada feature do Plan tem ao menos 1 arquivo correspondente.
- `[REC]` Cada role tem ≥1 dashboard navegável.
- `[REC]` Cada CRUD tem rotas listar/criar/editar/deletar.

### Em caso de erro
- `[REQ]` Aplicar **Padrão 4: auto-correção em build error** — ler arquivo, identificar linha exata, fix mínimo.
- `[REQ]` **Nunca** reescrever arquivo inteiro por causa de 1 erro de sintaxe.
- `[REQ]` **Nunca** ignorar erro pulando validação (`--no-verify`).

### Pós-condição
- `[REQ]` Build/lint/typecheck verde OU erro reportado ao usuário com diagnóstico.

---

## Mapeamento aos 6 padrões canônicos

| Padrão | Fase principal | Item do checklist |
|---|---|---|
| 1. Planning mode obrigatório | Design | seção 3 inteira |
| 2. Geração só após "Plan approved" | Refinement / Generation | gate REQ-DURO em Generation |
| 3. Iteração incremental por blocos | Generation | item "iteração incremental" |
| 4. Auto-correção em build error | Validation | item "Em caso de erro" |
| 5. Refusal explícito | Alignment | item "se pedido viola Stack Lock" |
| 6. Reuso de blocos prontos | Generation | item "reuso de blocos" |

## Mapeamento aos 5 antipadrões a bloquear

| Antipadrão | Fase do bloqueio | Mecanismo |
|---|---|---|
| 1. JSX cego em find_replace | Generation | "ler antes de editar" |
| 2. Layout sobrescrevendo Tailwind global | Validation | "lint passa" + revisão de `!important` |
| 3. Variável renomeada sem refs | Generation + Validation | grep obrigatório de identificadores |
| 4. Botões duplicados | Generation | "anti-duplicação" baseada em scan da página |
| 5. Troca parcial de paleta | Generation + Validation | grep de hex codes legados |

## Implementação sugerida (Fase 04)

```ts
// src/core/orchestrator/state.ts (futuro)
type Phase = 'discovery' | 'alignment' | 'design' | 'refinement' | 'generation' | 'validation';

interface PhaseGate {
  phase: Phase;
  required: string[];   // ids dos itens [REQ]
  recommended: string[]; // ids [REC]
  postCondition: () => boolean;
}
```

A Fase 04 importa este checklist como **dados** (yaml/json) e implementa a state machine.

## Referências cruzadas

- `CHAT_PLAYBOOK.md` — descrição narrativa das 6 fases.
- `GOVERNANCA.md` — regras invocadas pelos itens [REQ] de Refusal e Stack Lock.
- `ANTIPADROES.md` — catálogo dos antipadrões referenciados.
- `docs/Fase 04- Orchestrador (cérebro).md` — implementador desta state machine.
- `docs/Fase 18 - Testes de verdade.md` — onde a validação automática é cobrada.
