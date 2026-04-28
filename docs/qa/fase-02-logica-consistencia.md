# Fase 02 — Análise lógica e consistência

| Funcionalidade | Estado inválido encontrado | Causa | Correção sugerida |
|---|---|---|---|
| **Onboarding · modo modular** | 500 sem corpo legível; preferência salva mas geração não acontece | `runFullProjectBuild` lança e `/api/onboarding/route.ts:115` engole detalhes (`String(err?.message)`) só no log; UI vê genérico. | Devolver `{error, code, hint}` estruturado; UI mostra retry + opção "tentar modo legacy". |
| **Builder · debit de crédito** | Crédito é debitado mesmo quando `html===''` (LLM truncou ou devolveu não-HTML) | `orchestrator/index.ts:312` faz `UPDATE users SET credits = credits - 1` incondicional após `engine.generateProject` ok | Só debitar se `html.length>0` **ou** se `safe.flags` não contém `truncated`. Adicionar flag `truncated` no `guardOutput`. |
| **`extractHtml`** | Devolve `''` quando reply trunca (sem ` ``` ` final) | Regex `/```html\n([\s\S]*?)```/` exige fechamento | Fallback: se não achar fechamento, tentar `(?:```html\n)?([\s\S]*)$` + sanitizar; ou pedir ao LLM "continue". |
| **`appendMessage('user', userPrompt)`** | Histórico do projeto guarda **prompt do sistema** como mensagem do usuário | `api/onboarding/route.ts:153` faz `appendMessage(projectId, 'user', userPrompt)` onde `userPrompt = buildPromptFromClassifier()` | Salvar como `role:'system'` ou separar `user_intent` (texto cru do data_domain) de `prompt_built` (campo separado em outra tabela). |
| **Project type "ai_app"** | Promete "app com IA", entrega template SaaS | `core/builder/pipeline.ts:42` mapeia `ai_app→saas` por falta de template próprio | Criar `templates/ai_app.ts` com skeleton que já consome `/api/ai/chat`. |
| **Onboarding step counter** | UI diz "Passo 1 de 7" mas só há 6 perguntas | `total = questions.length + 1` (nome) é tratado como passo equivalente | Renomear para "Passo 1 de 6 + nome" ou separar em `step counter` + `name step` distintos visualmente. |
| **Currency** | Landing exibe USD; Stripe + Billing exibem BRL | Hardcode em `app/page.tsx` (USD) vs `BillingClient.tsx` (BRL) | Centralizar em `modules/billing/plans.ts` com `displayPrice(locale)` único. |
| **Plan caps** | Landing free: "3 projetos". Backend: ilimitado | Cópia em `LandingClient.tsx`. `core/billing/plans.ts` não tem `maxProjects` | Implementar `maxProjects` em `PLAN_CAPS` e bloquear no `POST /api/projects` ou remover da copy. |
| **Single-model lock** | Usuário pode mandar `model: 'ollama:foo'` no body de `/api/build`; backend ignora e usa `OLLAMA_MODEL` | `core/orchestrator/index.ts` ignora silenciosamente | Aceitar e validar contra whitelist; se inválido, 400. Hoje gera audit log com modelo errado. |
| **`/api/health` vs `/api/ai/chat` GET** | Health check do DB devolve 503 quando Postgres cai. Health do LLM (`GET /api/ai/chat`) **devolve 200 sempre**, só ecoa env vars. | `app/api/ai/chat/route.ts:21` não chama provider | Ping real ao Ollama; devolver `{ok:false}` com 503 se inalcançável. |
| **GitHub webhook** | Linka `integration_id` ao **primeiro user com mesmo `external_login`** | `api/integrations/github/webhook/route.ts:43` `LIMIT 1` | Resolver por `installation_id` quando GitHub App; ou rejeitar se múltiplos users com mesmo login. |
| **Avatar PATCH** | Aceita data-URL até 200KB sem validar dimensões nem MIME real (só content-type cabeçalho) | `settings/SettingsClient.tsx:64` valida no client; backend confia | Validar magic bytes server-side antes de salvar. |
| **Reset password tokens** | Tokens órfãos acumulam até hoje sem GC | Schema tem `expires_at` mas sem job de limpeza | `cron` ou query no `/admin` com `DELETE FROM password_reset_tokens WHERE expires_at < NOW() - INTERVAL '7 days'`. |
| **Fork** | `forkPublicProject` pode ser chamada com slug do **próprio usuário** | Não valida `if (project.user_id === user.id)` | Bloquear fork de si mesmo (sem valor) ou implementar "duplicar". |
| **`/api/projects/bulk-delete`** | Sem soft delete; permanente | `deleteManyProjects` usa `DELETE FROM`. Não há archive automático. | Política: arquivar primeiro; deletar só se `?force=1` + confirmação. |
| **Cache LLM** | Hit é por `(model, messages, templateId, blockIds, schemaSql)` mas inclui `userId` em `messages`? | `buildCacheKey` em orchestrator — preciso ver chave exata. Risco: dois usuários diferentes recebem mesma resposta cached (ok se determinístico) mas crédito do segundo é debitado e ele paga sem chamar LLM. | Documentar; debitar custo reduzido em hit (ex.: 0 crédito) ou exibir badge "cached". |
| **URL legacy vs modular** | Mesmo projeto vive em duas rotas dependendo de como foi criado | Branch em `OnboardingClient.tsx:140` (`if mode==='modular' → /app/{id}/files`) | Unificar: `/app/[slug]` com tabs `chat | files | preview`. |
| **Plan label casing** | `user.plan='pro'`, mas UI mostra "PRO" em settings, "Pro" em billing, "pro" no DB | Cada componente faz `toUpperCase()` ou title-case próprio | Função `displayPlan(plan)` única. |
| **Chat (`/chat`)** | `userId` browser persistido em localStorage `flow182.chat.userId.v1` (ex.: `browser-abc123`); não é o `users.id` real | Página existe paralelo ao auth — usuário logado tem outro id | Decidir: `/chat` é pública (anon) ou logada? Se logada, usar session. Se pública, mover para `/playground`. |
| **`/api/ai/stats`** | Endpoint público, sem auth, expõe agregados de uso da plataforma | `app/api/ai/stats/route.ts:17` sem `getSessionUser` | Mover para `/api/admin/ai-stats` + check `isAdmin`. |
| **`signin` race** | `router.push('/dashboard')` chamado antes do cookie firmar; observei `ERR_ABORTED` em request | UI faz fetch → push imediato; SSR `getSessionUser` pode não ver cookie no primeiro hit | Aguardar `await r.json()` + `router.refresh()` antes do push. |

## Lógica duplicada

- `extractHtml` repetido em **4 lugares** (corrigido pela auditoria 2026-04-28):
  - [src/app/api/onboarding/route.ts:23](../../src/app/api/onboarding/route.ts)
  - [src/app/api/projects/[id]/rebuild/route.ts:22](../../src/app/api/projects/[id]/rebuild/route.ts)
  - [src/app/app/BuilderClient.tsx:174](../../src/app/app/BuilderClient.tsx) (cliente)
  - [src/engines/web/adapter.ts:26](../../src/engines/web/adapter.ts)
  
  Mover para `core/ai/extract.ts` único.
- Rate-limit dispatch boilerplate (`if (!rl.ok) NextResponse.json(...)`) repetido em ~12 endpoints — wrapper `withRateLimit(key, max, window)`.
- Auth+ownership gate (`getSessionUser` → `getProject(user.id, id)` → 401/404) em ~15 routes — wrapper `withProjectOwner(handler)`.
- `parseId` definido em **toda** rota `[id]` (4× duplicado).

## Centralização sugerida

- **`modules/billing/plans.ts`** já existe; expandir para incluir labels, preços por moeda, limites.
- **`core/ai/extract.ts`**: parsers seguros (`extractHtml`, `extractJson`, `extractMarkdown`).
- **`infra/route-helpers.ts`**: `withAuth`, `withProjectOwner`, `withRateLimit`, `parseProjectId`.
- **`core/builder/templates.ts`**: incluir `aiApp` com skeleton mínimo.
