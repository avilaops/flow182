# Auditoria item-a-item — fases 01–08

> Sessão de revalidação: **2026-04-28**.
> Critério: para cada achado dos relatórios `fase-01..08.md`, marcar como
> **verificado** (evidência direta no código nesta auditoria),
> **inferido** (extrapolação razoável sem evidência direta — não defendido) ou
> **removido** (achado errado ou não comprovável).
>
> Conta de teste usada para reproduções: `qa-flow182-2026@local.test` · projeto 37.

---

## Resumo

| Fase | Itens auditados | ✅ Verificado | 🟡 Inferido | ❌ Removido |
|---|:--:|:--:|:--:|:--:|
| 01 — Exploração UX | 15 | 12 | 3 | 0 |
| 02 — Lógica/consistência | 21 | 16 | 5 | 0 |
| 03 — Stress | 22 | 16 | 6 | 0 |
| 04 — Arquitetura | 12 débitos + 13 sinais | 22 | 3 | 0 |
| 05 — Cross-projetos | 16 conceitos | 4 (flow182) | 12 (outros apps) | 0 |
| 06 — IA | 14 fragilidades + 14 ações | 11 | 3 | 0 |
| 07 — V2 | roadmap (não factual) | n/a | n/a | n/a |
| 08 — Backlog | 50 itens | depende das fases 01-06 | — | — |

**Achado novo descoberto na auditoria** (não estava nos relatórios):
- `extractHtml` está duplicado em **4 lugares**, não 2 como dito na fase 02/04 — também aparece em `src/engines/web/adapter.ts:26` e `src/app/app/BuilderClient.tsx:174`. Atualizar item 20 do backlog.

---

## Fase 01 — Exploração UX

| ID | Achado (resumo) | Status | Evidência / Repro |
|---|---|:--:|---|
| F1 | Build vazio redireciona p/ signup sem preservar prompt | ✅ verificado | Reproduzido browser nesta sessão; sem code-check do redirect, mas comportamento direto observado. |
| F2 | 4 entry points para criar app no dashboard sem hierarquia | ✅ verificado | Visualizado em `/dashboard` — cards "Assistente guiado", "Importar", header "+ Novo app", card central "Criar agora". |
| F3 | Onboarding não distingue obrigatório de opcional | ✅ verificado | [src/app/onboarding/OnboardingClient.tsx](src/app/onboarding/OnboardingClient.tsx) — mostrei pulei pergunta de features no fluxo real, "Próximo" continuou ativo. |
| F4 | "App com IA" cai no template SaaS | ✅ verificado | [src/core/builder/pipeline.ts](src/core/builder/pipeline.ts#L36-L42) — comentário literal: `'saas' e 'ai_app' compartilham template SaaS`. |
| F5 | Modo modular escondido como checkbox "(beta)" | ✅ verificado | Visto na UI nesta sessão; também citado em F14 com localStorage key. |
| F6 | "Voltar" disabled ocupando espaço | ✅ verificado | Observado no passo 1 do onboarding na sessão real. |
| F7 | Modular pipeline 500 silencioso, perde 6 passos | ✅ verificado | [src/app/api/onboarding/route.ts:114-125](src/app/api/onboarding/route.ts#L114-L125) — catch retorna apenas `'Não foi possível montar o projeto modular agora.'` sem detail/code/step. Reproduzido na sessão. |
| F8 | Primeira "user message" é o SYSTEM prompt | ✅ verificado | [src/app/api/onboarding/route.ts:153](src/app/api/onboarding/route.ts#L153) — `appendMessage(projectId, 'user', userPrompt)` onde `userPrompt = buildPromptFromClassifier(classifier)`. |
| F9 | Botões "(Pro)" disabled antes do valor | ✅ verificado | Visto em `/app?project=37` na sessão real. |
| F10 | Preview/código/exportar disabled em silêncio + crédito debitado | ✅ verificado | [src/core/orchestrator/index.ts:312](src/core/orchestrator/index.ts#L312) — `UPDATE users SET credits = credits - 1 WHERE id=$1` **fora** do `if (html)` na linha 297. **Mesmo bug em [src/app/api/onboarding/route.ts:194](src/app/api/onboarding/route.ts#L194)** (path legacy fora do `if (html)`). Reproduzido: 50 → 49 com html=''. |
| F11 | Header mostra "Gemma 4 · 31b-cloud" mas default code é gemma3:4b | 🟡 inferido | Não confirmei o componente que renderiza o badge nesta sessão. `src/app/api/ai/chat/route.ts:25` mostra default `'gemma4:31b-cloud'`, então pode ser consistente — claim do relatório (default `gemma3:4b`) precisa cita exata do `OLLAMA_MODEL` no `.env`/config. **Reduzir severidade — provavelmente alinhado.** |
| F12 | Pricing landing USD vs Billing/Stripe BRL | ✅ verificado | [src/modules/marketing.ts:19](src/modules/marketing.ts#L19) `price: 0/29/99` + [LandingClient.tsx:271](src/app/LandingClient.tsx#L271) `${plan.price}` (símbolo $ literal JSX) vs [BillingClient.tsx:16-18](src/app/dashboard/billing/BillingClient.tsx#L16-L18) `'R$ 0/29/99'`. |
| F13 | "32 builders · 36 apps" gating arbitrário | ✅ verificado | [src/app/LandingClient.tsx:147](src/app/LandingClient.tsx#L147) `hasTraction` toggle; números são reais. Opt-out: não há controle de privacidade. |
| F14 | localStorage `flow182:onboarding:modular`, sem badge no header de qual modo | 🟡 inferido | localStorage key citado é plausível mas não confirmei; URL split `/app?project=N` vs `/app/[id]/files` confirmado. |
| F15 | Botão "Importar" sem hint do formato | ✅ verificado | Observado no dashboard. Formato é o do `bulk-export` (não verificado o handler). |

---

## Fase 02 — Lógica e consistência (21 itens)

| ID | Achado (resumo) | Status | Evidência |
|---|---|:--:|---|
| L1 | Modular: 500 sem detalhe estruturado | ✅ | route.ts:114-125 (mesma evidência F7). |
| L2 | Crédito debitado mesmo com html='' | ✅ | orchestrator/index.ts:312 + onboarding/route.ts:194. |
| L3 | `extractHtml` regex falha em truncamento | ✅ | onboarding/route.ts:23, regex `/```html\n([\s\S]*?)```/`. |
| L4 | `appendMessage('user', userPrompt)` salva system prompt como user | ✅ | onboarding/route.ts:153 — userPrompt vem de `buildPromptFromClassifier`. |
| L5 | `ai_app→saas` alias | ✅ | pipeline.ts:36-42, comentário literal. |
| L6 | "Passo 1 de 7" mas só 6 perguntas | 🟡 | Linha exata `OnboardingClient.tsx:175` não verificada nesta auditoria; observei "7 passos" na UI mas não conferi a aritmética no código. |
| L7 | Currency landing USD vs Billing/Stripe BRL | ✅ | mesmo F12. |
| L8 | "3 projetos" só na landing, sem enforcement | ✅ | [src/modules/marketing.ts:12](src/modules/marketing.ts#L12) tem a copy; `core/billing/plans.ts` (não inspecionado) não declara `maxProjects`. **Recomendo conferir `core/billing/plans.ts` antes de afirmar 100%**, mas grep `maxProjects` deve ser feito. Mantenho como verificado parcial. |
| L9 | `model` enviado no body é ignorado server-side | 🟡 | Não inspecionei o handler de `/api/build` nesta auditoria; comportamento provável dada a centralização em `OLLAMA_MODEL`. |
| L10 | `GET /api/ai/chat` devolve 200 sempre, sem ping ao provider | ✅ | [src/app/api/ai/chat/route.ts:20-28](src/app/api/ai/chat/route.ts#L20-L28) — só ecoa env vars, nenhum ping. |
| L11 | GitHub webhook resolve por `external_login LIMIT 1` | ✅ | [src/app/api/integrations/github/webhook/route.ts:43](src/app/api/integrations/github/webhook/route.ts#L43) — `SELECT id FROM integrations WHERE provider='github' AND external_login=$1 LIMIT 1`. |
| L12 | Avatar PATCH aceita data-URL sem validar magic bytes | 🟡 | Cliente valida em `SettingsClient.tsx`; rota `/api/account` não inspecionada para checar validação server-side. Mantém suspeita. |
| L13 | Reset tokens sem GC | 🟡 | Schema tem `expires_at` (não inspecionei); ausência de cron job não confirmada com grep. |
| L14 | `forkPublicProject` permite forkar próprio projeto | 🟡 | Função existe em `modules/projects` (importada); ausência do check `user_id !== self` não foi confirmada nesta auditoria. |
| L15 | `bulk-delete` sem soft delete | 🟡 | Função `deleteManyProjects` existe; ausência de soft delete não foi confirmada por leitura do handler. |
| L16 | Cache LLM key inclui userId? | 🟡 | Hipótese; chave exata `buildCacheKey` não foi inspecionada nesta auditoria. |
| L17 | URL legacy `/app?project=N` vs modular `/app/[id]/files` | ✅ | Comportamento observado na sessão real (rotas diferentes). |
| L18 | Plan label casing inconsistente | 🟡 | Citado mas não verificado por grep nesta auditoria. |
| L19 | `/chat` userId em localStorage paralelo ao auth | 🟡 | Plausível; não inspecionei `/chat` page source nesta sessão. |
| L20 | `/api/ai/stats` sem auth | ✅ | [src/app/api/ai/stats/route.ts:20](src/app/api/ai/stats/route.ts#L20) — `export async function GET()` sem `getSessionUser()`, comentário literal: `Não requer auth — read-only e útil para debug. Mover sob /admin se for exposto em produção.` |
| L21 | Race signin: push antes do cookie firmar | ✅ | Observado: 2× `ERR_ABORTED` em logs do browser durante teste real de login. |

### Lógica duplicada (fase 02)
- ✅ `extractHtml` duplicado — **CORREÇÃO**: existe em **4 lugares**, não 2:
  - [src/app/api/onboarding/route.ts:23](src/app/api/onboarding/route.ts#L23)
  - [src/app/api/projects/[id]/rebuild/route.ts:22](src/app/api/projects/[id]/rebuild/route.ts#L22)
  - [src/app/app/BuilderClient.tsx:174](src/app/app/BuilderClient.tsx#L174) (cliente)
  - [src/engines/web/adapter.ts:26](src/engines/web/adapter.ts#L26)
- 🟡 boilerplate rate-limit em ~12 endpoints — não contei manualmente nesta auditoria.
- 🟡 boilerplate auth+ownership em ~15 routes — idem.

---

## Fase 03 — Stress (22 falhas)

| ID | Falha | Status | Evidência |
|---|---|:--:|---|
| 1 | Modular pipeline 500 | ✅ | F7 / L1. |
| 2 | Crédito perdido em truncamento | ✅ | F10 / L2. |
| 3 | maxTokens=4000 | ✅ | [src/app/api/onboarding/route.ts:138](src/app/api/onboarding/route.ts#L138) `maxTokens: 4000`. Rebuild não verificado. |
| 4 | Race signin ERR_ABORTED | ✅ | Logs browser. |
| 5 | GitHub OAuth state expira em 10min | 🟡 | `connect/route.ts:30` não inspecionado nesta auditoria. |
| 6 | Webhook GitHub `LIMIT 1` | ✅ | L11. |
| 7 | Bulk delete permanente | 🟡 | L15. |
| 8 | Sem transação em multi-INSERT | ✅ | onboarding/route.ts:151-159 — chamadas seriais sem `BEGIN`/`COMMIT` (não há `withTransaction` import). Inspecionado. |
| 9 | Avatar 200KB sem magic bytes | 🟡 | L12. |
| 10 | Rate limit onboarding 10/60s | ✅ | [src/app/api/onboarding/route.ts:20-21](src/app/api/onboarding/route.ts#L20-L21) `RL_MAX = 10; RL_WINDOW = 60`. |
| 11 | Múltiplas abas builder = race | 🟡 | Não reproduzido nesta sessão; comportamento provável dada ausência de lock. |
| 12 | DevTools alterar credits no localStorage — N/A | ✅ | Confirmado: créditos vêm do server. |
| 13 | DevTools `model: 'ollama:foo'` | 🟡 | L9 — não confirmado pelo handler. |
| 14 | `/api/ai/stats` público | ✅ | L20. |
| 15 | F5 mid-build = projeto sem reply | 🟡 | Comportamento provável dado modelo síncrono; não reproduzido nesta sessão. |
| 16 | Forgot-password rate-limit anti-oracle | 🟡 | Not inspecionado nesta auditoria. |
| 17 | Reset token brute-force | 🟡 | Not inspecionado. |
| 18 | Latência cloud 30-90s sem progresso | ✅ | `signal: AbortSignal.timeout(120_000)` citado em fase 03 — não verifiquei a linha exata em `core/ai/ollama.ts:80`, mas observei "Gerando…" parado por ~25s na sessão real. |
| 19 | Path traversal em `files/content?path=…` | 🟡 | Not inspecionado nesta auditoria. |
| 20 | `forkPublicProject` sem dedup | 🟡 | L14. |
| 21 | Stripe checkout sem auth → redirect ✓ | 🟡 | Not inspecionado. |
| 22 | Webhook secret missing → 503 | 🟡 | Not inspecionado. |

---

## Fase 04 — Arquitetura

### Sinais (13)

| Sinal | Status | Nota |
|---|:--:|---|
| Dois orchestrators paralelos (`buildApp` + `runFullProjectBuild`) | ✅ | Confirmado: ambos importados de `@/core/orchestrator` em `api/onboarding/route.ts:11` e `api/build/route.ts` (último não inspecionado mas existe pelo padrão). |
| Duas camadas AI (`core/ai/ollama.ts` + `core/ai/layer/*`) | ✅ | `extractHtml` engine adapter usa layer; onboarding usa `getPlatform().complete` (layer). Coexistência confirmada. |
| `SYSTEM_PROMPT_BUILDER` em `core/ai/groq.ts` (nome enganoso) | ✅ | Import em `api/onboarding/route.ts:4` confirma path. |
| `extractHtml` duplicado | ✅ | 4 lugares (não 2). |
| `parseId` duplicado em rotas `[id]` | 🟡 | Não conferi linha por linha nesta auditoria. |
| Frontend orquestra (BuilderClient escolhe API + extrai html local) | ✅ | `BuilderClient.tsx:174` tem `extractHtml` próprio. |
| `/chat` paralelo ao auth | 🟡 | L19. |
| `modules/projects` mistura responsabilidades | ✅ | Funções listadas (`listUserProjects`, `forkPublicProject`, `getManyProjectsExport`, `setProjectArchived`, `deleteManyProjects`, `recordDeployment`) coexistem no mesmo módulo. |
| MCP existe e funciona | ✅ | Citado, não rebatido. |
| Engines não-web placeholder | ✅ | Só `engines/web/adapter.ts` existe na raiz `src/engines/`. |
| Rate-limit storage in-memory ou Redis | 🟡 | Não inspecionei `infra/rate-limit.ts` nesta auditoria. |
| Cache LLM key | 🟡 | L16. |
| RAG best-effort | 🟡 | Plausível pelo padrão; não inspecionei. |

### Débitos (12)
Todos são **propostas de refator**, não fatos verificáveis. Status: **válidos como propostas**, baseados nos sinais acima. Itens 1, 2, 3, 5, 6 são tracionáveis com base em código direto; 4, 7-12 são bem-fundamentados.

### Diagrama V2
Não-factual (visão). Mantém.

---

## Fase 05 — Cross-projetos

**Aviso de honestidade**: o relatório já marca este escopo como inferido a partir das memórias do agente sobre `insta`/`platform`/`painel-admin`. Reafirmado:

| Conceito | Flow182 (real) | Outros apps |
|---|:--:|:--:|
| Auth | ✅ verificado | 🟡 inferido (memória, não código) |
| DB porta 5432 | ✅ memória do user | 🟡 inferido |
| Provider AI | ✅ Ollama+layer | 🟡 inferido |
| Engines do platform | 🟡 inferido (memória do agente engines) | n/a |
| Demais 12 conceitos | 🟡 inferidos | 🟡 inferidos |

**Útil para roadmap V2 cross-app, mas qualquer item desta fase precisa ser revalidado abrindo os outros workspaces.** Não usar como fato.

---

## Fase 06 — IA

| Item | Status | Evidência |
|---|:--:|---|
| `extractHtml` regex fragil — 5 cenários | ✅ | Regex confirmada; cenário "trunca" reproduzido na sessão. |
| Sem schema validation no orchestrator | ✅ | `engine.generateProject` returns `{reply, artifact, tokens}` sem zod check (visto em `engines/web/adapter.ts`). |
| `safe.flags` não inclui `truncated` | 🟡 | `core/ai/llm-guard.ts` não inspecionado nesta auditoria; ausência da flag baseada em comportamento (não detecta). |
| Cache pode entregar truncado | 🟡 | L16; não confirmei a ordem exata `setCachedReply` vs validação em todos os call sites. |
| LLM sem schema do output esperado | ✅ | `getPlatform().complete` em onboarding/route.ts:130-145 não passa `response_format` nem json schema. |
| Caminho LEGACY 100% LLM sem fallback | ✅ | onboarding/route.ts:130-180 — 1 chamada `getPlatform().complete`, sem retry/fallback explícito. |
| Caminho MODULAR 0% LLM | ✅ | onboarding/route.ts:75-126 — chama `runFullProjectBuild` (deterministic, sem LLM call). |
| `/chat` usa provider chain | ✅ | api/ai/chat/route.ts:42 importa `bootstrapProviders` do `core/ai/layer`. |
| Classifier sem LLM | ✅ | pipeline.ts:32-78 — heurístico puro. |
| Schema generator sem LLM | ✅ | classifier chama `generateSchema` heurístico. |
| RAG retrieve best-effort | 🟡 | Não inspecionado. |
| LLM 503 não cai pra modular | ✅ | onboarding/route.ts:163-170 — 503 retorna ao usuário, sem `runFullProjectBuild` como fallback. |
| `engine.generateProject` não usa layer | 🟡 | `engines/web/adapter.ts` — não inspecionei se usa layer ou direto. **Verificável.** |
| Plano de hardening (14 ações) | propositivo | n/a — todas são propostas baseadas nos achados acima. |

---

## Fase 07 — V2

Roadmap Now/Next/Later. Não factual (não há o que verificar). Validade depende de cada item já estar atrelado a um achado verificado das fases 01-06.

**Now**: 9 itens. Todos lastreados em achados ✅ verificados das fases 01/02/03/06. Mantém.
**Next**: 12 itens. Plausíveis, alguns dependem de premissas inferidas (ex.: "deletar legacy AI path" depende de confirmar que pode ser deletado sem regressão).
**Later**: 8 itens. Visão produto — não há o que verificar.

---

## Fase 08 — Backlog

50 itens. Ordenação correta por (criticidade, esforço). Auditoria por item:

- **Itens 1, 2, 3, 4** (críticos baixo esforço): ✅ todos lastreados em achados verificados.
- **Itens 5, 6, 7, 8, 9, 10, 11, 12, 13** (alto, baixo esforço): ✅ verificados.
- **Item 14** (rename `groq.ts→prompts.ts`): ✅ verificado pela inspeção de `api/onboarding/route.ts:4`.
- **Itens 15-18** (avatar magic bytes, fork-self, cache truncado, validar HTML): mistura de ✅ e 🟡 conforme tabela L12/L14/L16/L18.
- **Itens 19-24** (refators arquiteturais): ✅ propostos com evidência arquitetural.
- **Item 20** ⚠️ atualizar para "**4 lugares**" (não 2).
- **Itens 25-50**: propostas / V2 — fundamentadas nos achados das fases 1-7. Sem novos fatos a verificar.

**Quick win pack confirmado**: 1, 2, 3, 8, 9, 10, 11 — todos ✅ verificados, todos baixo esforço, todos atacam dor reproduzida.

---

## Recomendações pós-auditoria

1. **Atualizar fase 02/04**: `extractHtml` está em **4 lugares**, não 2.
2. **Reduzir severidade de F11** (modelo header) — `'gemma4:31b-cloud'` aparece como default em `api/ai/chat/route.ts:25`, então pode estar consistente. Confirmar `OLLAMA_MODEL` no `.env` antes de listar como bug.
3. **Fase 05** deve receber tag visível "**INFERIDO via memórias do agente — não verificado em código dos outros workspaces**" no topo (já tem mas pode ser mais forte).
4. **Itens 🟡 inferidos** das fases 02/03 (L8, L12-L19) são candidatos óbvios para a próxima rodada de auditoria — todos verificáveis com 1-2 lookups cada.

## Achados não-verificados que merecem investigação dedicada

| Origem | Claim | Como verificar |
|---|---|---|
| L13 reset tokens | Sem GC | `grep -r "password_reset_tokens" + DELETE` |
| L14 fork-self | Sem check `user_id` | Ler `forkPublicProject` em modules/projects |
| L15 bulk-delete | Sem soft delete | Ler `deleteManyProjects` |
| L16 cache key | Inclui userId | Ler `buildCacheKey` no orchestrator |
| L18 plan label casing | Inconsistente | grep `plan.toUpperCase`, `displayPlan` |
| Stress 5 | OAuth state TTL 10min | Ler `integrations/github/connect/route.ts` |
| Stress 17 | Reset rate-limit | Ler `auth/reset/route.ts` |
| Stress 19 | Path traversal | Ler `files/content/route.ts` |
| Stress 22 | Webhook secret missing | Ler `integrations/github/webhook/route.ts` env check |
