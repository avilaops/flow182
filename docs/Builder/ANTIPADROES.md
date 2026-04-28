# ANTIPADROES — Catálogo de erros recorrentes do chat/builder

> **Status:** spec canônica. Será corpus para RAG (Fase 02) e regras para LLM Guard (Fase 29).
> **Fonte primária:** transcript do Saúde Pet em `docs/Exemplo de um chat.md` (~30 turnos).
> **Última revisão:** 27/abr/2026.

## Como ler

Cada antipadrão tem 5 campos:

- **Sintoma** — o que o usuário ou o build observa.
- **Causa raíz** — porque a IA caiu nele.
- **Regra preventiva** — o que o Orchestrator deve aplicar antes do erro acontecer.
- **Citação do transcript** — turno onde foi observado (resumido).
- **Mitigação se já aconteceu** — fix mínimo.

---

## #1 — JSX cego em `find_replace`

**Sintoma**
```
Failed to add source location to JSX: SyntaxError: Unterminated JSX contents.
ERROR: Unexpected end of file before a closing "div" tag
```

**Causa raíz**
A IA fez `find_replace` adicionando ou removendo blocos JSX **sem ler o arquivo inteiro antes**, causando descasamento de tags. Aconteceu múltiplas vezes em `PerfilTutor.jsx`, `VetDashboard.jsx`, `TutorDashboard.jsx`, `AcompanhamentoAtendimento.jsx`.

**Regra preventiva**
- `[REQ]` Antes de qualquer `find_replace` em arquivo `.jsx/.tsx`, **ler o arquivo** (ou ao menos o range alvo + 5 linhas de contexto).
- `[REQ]` Edição que insere/remove tag deve incluir tag de abertura E fechamento na mesma operação.
- `[REQ]` Validar JSX parser **logo após** a edição, não em batch no final.

**Citação do transcript**
> "Failed to add source location to JSX: SyntaxError: Unterminated JSX contents. (165:10)" — em `PerfilTutor.jsx`, depois de adicionar botão de capa.

**Mitigação**
- Ler arquivo inteiro.
- Identificar a tag não fechada.
- Fazer 1 edição cirúrgica fechando.
- **Nunca** reescrever o arquivo inteiro.

---

## #2 — Layout sobrescrevendo Tailwind via `!important` global

**Sintoma**
- AdminWeb cortado em mobile width (`max-w-lg`).
- Modo escuro com cores hardcoded que ignoram variáveis CSS.
- Botões com cor errada que não atualizam ao trocar paleta.

**Causa raíz**
`Layout.jsx` aplicou regras `!important` para forçar dark mode, criando conflito impossível de resolver localmente. Cada página passou a precisar de override que reintroduz o problema.

**Regra preventiva**
- `[REQ]` `Layout.jsx` **nunca** usa `!important` em CSS global.
- `[REQ]` Dark mode é controlado por classes `dark:` do Tailwind, lendo de `localStorage` + `prefers-color-scheme`.
- `[REQ]` Quando uma página precisa **escapar** do container (ex: AdminWeb full-width), Layout **detecta** via `currentPageName` e remove o `max-w-lg` condicionalmente — não a página força com hack.
- `[REQ]` Cores oficiais vivem em CSS variables (`--primary`, `--background` etc.). Componentes usam `bg-primary` ou `hsl(var(--primary))`, **nunca** hex hardcoded.

**Citação do transcript**
> "A página veio cortada no meio…" — AdminWeb cortada por `max-w-lg` do Layout. Resolvido com check `currentPageName === 'AdminWeb'`.

**Mitigação**
- Mover regras `!important` para variáveis CSS.
- Adicionar exceção condicional no Layout para páginas full-width.
- Substituir hex hardcoded por classes Tailwind.

---

## #3 — Variável renomeada sem atualizar referências

**Sintoma**
```
Lint failed: 'aguardandoAprovacao' is not defined. (no-undef)
```

**Causa raíz**
A IA renomeou `aguardandoAprovacao` → `atendimentoAguardando` em `loadData()` mas **deixou referências antigas** em outras partes do mesmo arquivo (modal de cancelamento, render condicional).

**Regra preventiva**
- `[REQ]` Antes de renomear identificador, fazer `grep` no arquivo (e idealmente no projeto) por todas as ocorrências.
- `[REQ]` Renomear via tool de refactor da linguagem (não `find_replace` cego em string), quando disponível.
- `[REQ]` Validation roda lint logo após renomear.

**Citação do transcript**
> "Lint failed: 'aguardandoAprovacao' is not defined" — em `TutorDashboard.jsx` linha 273, após mudança no fluxo de aprovação.

**Mitigação**
- `grep` o nome antigo.
- Substituir todas as ocorrências em uma única operação.
- Rodar lint.

---

## #4 — Duplicação de feature em iterações diferentes

**Sintoma**
- Dois botões "Avaliar" no mesmo histórico, com lógicas diferentes.
- "Próximas Consultas" aparecendo em 2 lugares no dashboard.
- Dois sistemas de notificação (`NotificacoesTutor` + `NotificacoesPush`) sem coordenação clara.

**Causa raíz**
Em iterações longas (ex: turno 18 e turno 25), o usuário pediu a "mesma" feature de forma ligeiramente diferente. A IA criou duas implementações em vez de **detectar overlap** e estender a existente.

**Regra preventiva**
- `[REQ]` Antes de criar componente novo, escanear `src/components/` por nome similar.
- `[REQ]` Antes de adicionar seção em página existente, ler a página e identificar seções similares.
- `[REQ]` Se overlap detectado: oferecer ao usuário a escolha "estender existente" vs "criar novo".

**Citação do transcript**
> "Adicione um botão de avaliar veterinário no histórico" (turno 23) — usuário não percebeu que já existia avaliação inline no card. Resultado: 2 caminhos de avaliação coexistindo.

**Mitigação**
- Auditar duplicatas trimestralmente.
- Consolidar em 1 implementação.
- Manter alias/redirect para a antiga durante transição.

---

## #5 — Troca parcial de paleta (orange ↔ turquesa)

**Sintoma**
- "Botões deveriam ser laranja, mas alguns ficaram turquesa".
- Modo escuro azul mas alguns botões ainda em laranja.
- Usuário precisa pedir 4 vezes "trocar TODOS os botões".

**Causa raíz**
Cor declarada como hex inline (`style={{ background: "#E8A44A" }}`) em dezenas de lugares. Quando o usuário pediu mudança de paleta, a IA fez `find_replace` **sem `replace_all`**, deixando ocorrências espalhadas.

**Regra preventiva**
- `[REQ]` Cores oficiais ficam em **CSS variables** ou **classes Tailwind tematizáveis**, nunca hex inline.
- `[REQ]` Quando o usuário pede troca de paleta, fazer `grep` do hex antigo em todo o projeto antes de declarar pronto.
- `[REQ]` Validation pós-troca: scan por hex codes legados, retornar lista.
- `[REC]` Migrar progressivamente para `bg-primary` / `text-primary` / `hsl(var(--*))`.

**Citação do transcript**
> "Todos os botões são laranjas. Altere os botões clicáveis de azul turquesa para laranja…" → mesmo após várias edições, voltou: "Os botões laranja fiquem azul turquesa."

**Mitigação**
- Inventário de hex codes via `grep -E '#[0-9a-fA-F]{6}'`.
- Substituir por variáveis em uma migração só.
- Documentar paleta oficial em `docs/Builder/PALETA.md` (futuro).

---

## #6 (bonus) — Refinement infinito

**Sintoma**
Usuário muda o Plan 6+ vezes antes de aprovar. Geração nunca acontece. Conversa fica perdida.

**Causa raíz**
A IA aceita refinements ilimitados sem sugerir o caminho alternativo: "vamos gerar com o que temos e iterar via novos turnos".

**Regra preventiva**
- `[REQ]` Após 3 refinements consecutivos, oferecer: "vamos gerar a versão atual e ajustar via novos turnos? Iteração incremental é mais rápida."
- `[REC]` Numerar versões do Plan (v1, v2, …) para o usuário ver progresso.

**Mitigação**
Reset do contexto: pedir para o usuário declarar 3 prioridades e gerar baseado nisso.

---

## #7 (bonus) — Refusal silencioso

**Sintoma**
A IA "tentou" implementar customização de tela de login da plataforma, gerou código que não tem efeito, usuário descobre na hora errada.

**Causa raíz**
Refusal não foi explícito. A IA preferiu "tentar" a recusar.

**Regra preventiva**
- `[REQ]` Refusal protocol da `GOVERNANCA.md` é executado em **Alignment**, não em Generation.
- `[REQ]` Refusal **sempre** oferece alternativa válida.
- `[REQ]` Resposta de recusa começa com "Não é possível porque…" — termo claro.

**Citação do transcript**
> "Essa página de login não pode ficar em português porque ela faz parte do sistema de autenticação nativo da plataforma Flow182…" — refusal correto, mas chegou tarde, após o usuário insistir 3 vezes.

**Mitigação**
- Reconhecer o pedido na primeira ocorrência.
- Aplicar refusal protocol cedo.

---

## Como esta lista alimenta as próximas fases

| Antipadrão | Fase 02 (RAG) | Fase 04 (Orchestrator) | Fase 18 (Testes) | Fase 29 (Segurança/Guard) |
|---|---|---|---|---|
| #1 JSX cego | corpus | gate Generation | teste de smoke JSX | LLM Guard rule |
| #2 Layout `!important` | corpus | gate Validation | regression visual | code review rule |
| #3 Refs órfãs | corpus | gate Validation (lint) | typecheck | LLM Guard rule |
| #4 Duplicação | corpus | gate Generation (scan) | dedup test | review |
| #5 Paleta parcial | corpus | gate Validation (grep hex) | snapshot tests | review |
| #6 Refinement infinito | corpus | gate Refinement (count) | UX log | — |
| #7 Refusal silencioso | corpus | gate Alignment | conversational test | LLM Guard rule |

## Referências cruzadas

- `CHAT_PLAYBOOK.md` — fase onde cada antipadrão é prevenido.
- `CHECKLIST_CHAT.md` — itens de checklist correspondentes.
- `GOVERNANCA.md` — regras de fundo que são violadas.
- `TEMPLATE_SAUDE_PET.md` — caso real onde os antipadrões ocorreram.
- `docs/Exemplo de um chat.md` — transcript fonte com timestamps.
- `docs/Fase 02 - RAG (memória inteligente).md` — quem consome este catálogo como corpus.
- `docs/Fase 29 - Seguranca.md` — quem traduz em LLM Guard rules.
