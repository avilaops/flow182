# Fase 08 — Backlog priorizado V2

> Consolidação executável das fases 01–07. Ordenado por **(criticidade desc, esforço asc)**.

## Legenda
- **Criticidade**: 🔴 crítico · 🟠 alto · 🟡 médio · 🟢 baixo
- **Esforço**: B(aixo) · M(édio) · A(lto)

| # | Item | Criticidade | Esforço | Projeto | Impacto real | Solução objetiva | Origem |
|---|------|:--:|:--:|:--:|---|---|:--:|
| 1 | Estornar crédito quando `html===''` ou truncado | 🔴 | B | flow182 | Cobrança indevida em ~30% das gerações grandes (template SaaS) | `if (!html) return; UPDATE credits++;` ou condicional no `UPDATE` | F1·F10, F2 |
| 2 | Detectar truncamento (reply sem ` ``` ` final) | 🔴 | B | flow182 | Causa raiz dos refunds + preview vazio silencioso | flag `truncated` no `guardOutput`; `safe.flags.includes('truncated')` impede commit + cache | F2·F3 |
| 3 | Aumentar `maxTokens` de 4000→8000 (ou por template) | 🔴 | B | flow182 | SaaS template excede 4k tokens consistente | hardcode em `api/onboarding:138` e `rebuild:104` ou expor `template.expectedMaxTokens` | F3 |
| 4 | `/api/ai/stats` requer admin | 🔴 | B | flow182 | Vazamento de telemetria pública | mover rota para `/api/admin/ai-stats` + `isAdmin` gate | F2·F3 |
| 5 | Modular pipeline 500 → log detalhado + UI hint | 🔴 | M | flow182 | Feature anunciada inutilizável (reproduzido nesta sessão) | wrap `runFullProjectBuild` com `try` por step; devolver `{error,code,step}`; UI sugere fallback legacy | F1·F2·F3 |
| 6 | Sem transação em multi-INSERT (onboarding) | 🟠 | B | flow182 | Projetos parciais corrompem UX | `withTransaction(client => …)` em `api/onboarding:151-159` e `orchestrator:300-310` | F2·F3 |
| 7 | Currency unificado (BRL ou auto-locale) | 🟠 | B | flow182 | Pricing landing $/Stripe BRL → fricção brutal | `displayPrice(plan, locale)` em `modules/billing/plans.ts`; landing usa o mesmo | F1·F2 |
| 8 | Esconder SYSTEM_PROMPT do chat history visível | 🟠 | B | flow182 | Confunde "minha mensagem" com prompt construído | `appendMessage(role:'system')` ou separar `prompt_built` do `user_intent`; UI filtra `role==='user'` que não veio do textarea | F1·F2 |
| 9 | Botões "(Pro)" disabled → CTA upgrade | 🟠 | B | flow182 | Paywall antes de valor | `<button onClick={→/pricing}>Desbloqueie no Pro</button>` | F1 |
| 10 | Ocultar "Voltar" disabled no passo 1 | 🟢 | B | flow182 | Ruído | `step>0 ? <Voltar/> : null` | F1·F6 |
| 11 | Marcar perguntas opcionais no onboarding | 🟠 | B | flow182 | Usuário não sabe que pode pular | tag `(opcional)` ao lado do título quando `!required` | F1·F2 |
| 12 | Reduzir 4 entry points do dashboard para 2 | 🟠 | B | flow182 | Decision paralysis | Manter "Wizard guiado" + "Conversar com IA"; mover "Importar" para menu | F1 |
| 13 | Validar Build vazio + preservar prompt em /signup | 🟠 | B | flow182 | Perde input + frustração após signup | `prompt && router.push(\`/signup?next=/app&prompt=\${enc}\`)` | F1 |
| 14 | Renomear `core/ai/groq.ts` → `core/ai/prompts.ts` | 🟢 | B | flow182 | Confusão devs | rename + import update | F4 |
| 15 | Validar magic bytes no avatar PATCH | 🟠 | B | flow182 | Stored corrupted images / XSS via SVG | check primeiros bytes contra MIME declarado server-side | F2·F3 |
| 16 | Bloquear `forkPublicProject` do próprio user | 🟢 | B | flow182 | Sujeira em dashboard | check `project.user_id !== user.id` | F2·F3 |
| 17 | Cache LLM hit cross-user debita crédito sem chamar LLM | 🔴 | B | flow182 | Cobrança indevida sistemática em hot path (template padrão no onboarding); 2 users com mesmas respostas → 2º paga sem chamar LLM. Também: não `setCachedReply` se reply truncado | (a) `if (cacheHit) skip credits--` **ou** (b) incluir `userId` em `buildCacheKey` (`core/ai/cache.ts:23`) **ou** (c) cobrar fração em hit. E `if (html.length>0 && !truncated) setCachedReply(...)` | F6 + AUDITORIA-R2 §4 |
| 18 | Validar HTML mínimo (`<html`, `<body>`) pós-extract | 🟠 | M | flow182 | Hoje passa qualquer string | parse defensivo + flag `invalid_html` | F6 |
| 19 | Wrappers `withAuth/withProjectOwner/withRateLimit` | 🟠 | M | flow182 | -30% boilerplate em routes; consistência | `infra/route-helpers.ts` | F2·F4 |
| 20 | Centralizar `extractHtml` em `core/ai/extract.ts` | 🟢 | B | flow182 | Duplicação | mover + reusar em 2 routes | F2·F4 |
| 21 | `ai_app` com template próprio | 🟠 | M | flow182 | Promessa quebrada | criar `templates/ai_app.ts` consumindo `/api/ai/chat` | F1·F2 |
| 22 | Auto-retry com "continue" quando truncado | 🟠 | M | flow182 | Resgata builds que hoje viram refund | enviar `messages.push(reply); push({role:'user', content:'continue, mesmo bloco html'})` | F6 |
| 23 | Auto-fallback modular se LLM falha 2× | 🟠 | M | flow182 | Reduz abandono | UI: "Tentar modo determinístico" botão | F6·F7 |
| 24 | `engine.generateProject` usar `core/ai/layer/*` | 🟠 | M | flow182 | Hoje há 2 stacks AI; só `/chat` usa fallback | substituir chamada direta por `getAi().chat` da layer | F4·F6 |
| 25 | Job system assíncrono + SSE para builds longos | 🟠 | A | flow182 | Reload mid-build = projeto corrompido | tabela `build_jobs(status)`; UI polling/SSE | F3·F4 |
| 26 | Unificar URLs `/app/[slug]?view=…` | 🟠 | A | flow182 | Legacy vs modular têm rotas/layouts diferentes | nova rota + redirects das antigas | F1·F2·F4·F7 |
| 27 | Versionamento (snapshots por geração) | 🟠 | M | flow182 | Sem undo, sem comparação | tabela `project_versions(html, created_at)` | F7 |
| 28 | GitHub OAuth state TTL 30min | 🟡 | B | flow182 | Sessão de auth expira em 10min | `maxAge: 1800` | F3 |
| 29 | GitHub webhook resolver via `installation_id` | 🟡 | M | flow182 | LIMIT 1 por external_login frágil | migrar para GitHub App + per-installation auth | F2·F3 |
| 30 | Schema validation com Zod nos bodies | 🟡 | M | flow182 | Hoje manual + inconsistente | `parseBody(req, Schema)` helper | F4·F6 |
| 31 | `modules/projects.ts` → submódulos por responsabilidade | 🟡 | M | flow182 | Arquivo gigante misto | sub-pacotes read/write/share/export/deploy | F4 |
| 32 | Storage abstraction para avatares + futuros assets | 🟡 | M | flow182 | base64 inline não escala | `infra/storage.ts` (local→S3 swap) | F4 |
| 33 | Soft delete com lixeira | 🟡 | M | flow182 | DELETE permanente sem undo | flag `deleted_at`; restore UI; cron purge >30d | F3 |
| 34 | Templates "3 projetos" cap real (free) | 🟡 | B | flow182 | Landing promete cap, backend ignora | check em `POST /api/projects` | F2 |
| 35 | LLM logs schema cross-app | 🟡 | A | cross | Cada app tem `llm_logs` próprio | tabela compartilhada `llm_calls` por DB ou warehouse | F5 |
| 36 | SSO Avila (id provider único) | 🟠 | A | cross | Conta separada por app mata cross-sell | `auth.avilainc` + cookies em `*.avilainc` | F5·F7 |
| 37 | GitHub App único Avila | 🟡 | M | cross | Hoje N Apps separadas | unificar OAuth + scopes per-app | F5 |
| 38 | Stripe Customer/Plans compartilhados | 🟡 | M | cross | Replicação de planos por app | products no Stripe único; lookup por metadata | F5·F7 |
| 39 | Engines do `platform` consumidas pelo Flow182 | 🟡 | A | cross | Flow182 só faz HTML; platform tem 36 endpoints prontos para 3d/gpu/unity | quando user escolhe template não-web → POST `/v1/engines/projects/.../components` | F5·F7 |
| 40 | Eval suite contínua (CI bloqueia <90%) | 🟡 | A | flow182 | Sem rede de qualidade | dataset prompts → run → screenshot diff vs baseline | F6·F7 |
| 41 | LLM-as-judge para validar reply vs prompt | 🟢 | M | flow182 | Detectar drift de formato | 2ª chamada (modelo barato) score 0-1 | F6·F7 |
| 42 | Streaming SSE com cancel | 🟠 | M | flow182 | Cold-start cloud (~30s) sem feedback | SSE + abort controller | F3·F6·F7 |
| 43 | Telemetria persistente (não rolling RAM) | 🟡 | M | flow182 | `getAiStats` perde no restart | persistir em DB ou ClickHouse/Tinybird | F4 |
| 44 | Dashboard estado vazio com sample auto-gerado | 🟢 | B | flow182 | "Vamos criar seu primeiro app" sem demo viva | botão "veja um exemplo" → fork público pré-pronto | F1·F7 |
| 45 | Mobile preview viewports | 🟢 | B | flow182 | Sem teste responsivo no preview | iframe + width selector | F7 |
| 46 | AI debug ("por que está branca?") | 🟡 | M | flow182 | Usuário não sabe diagnosticar | LLM olha html + explica + sugere prompt | F7 |
| 47 | Auto-archive projetos 90d sem update | 🟢 | B | flow182 | Lista poluída | cron + flag | F7 |
| 48 | Frontend "decisão build vs rebuild" → backend | 🟢 | M | flow182 | Lógica de domínio no client | endpoint único `POST /api/projects/.../iterate` | F4 |
| 49 | Renomear `/chat` → `/playground` ou integrar com auth | 🟢 | M | flow182 | Janela paralela com userId localStorage | decidir + mover ou ligar a session | F2·F4 |
| 50 | Domain comprar inline (.flow182.app + custom) | 🟡 | A | flow182 | Diferencial premium | parceria registrar + Stripe | F7 |

---

**Top 10 acionáveis essa semana** (criticidade ≥ 🟠 + esforço B):
1, 2, 3, 4 (críticos baixos esforço) +
6, 7, 8, 9, 10, 11

**Quick win pack 1 dia**: itens 1, 2, 3, 8, 9, 10, 11 — eliminam o problema mais reportável (preview vazio + cobrança indevida + paywall agressivo).
