# Fase 03 — Stress / quebra

> Foco: tentativas de quebrar o sistema com fluxos rápidos, repetições, manipulação de input, condições adversas.

| # | Falha | Reprodução | Causa provável | Fix imediato | Mudança V2 |
|---|---|---|---|---|---|
| 1 | **Modular pipeline 500** silencioso | `/onboarding` → marcar **Modo modular** → completar passos → **Gerar app** | `runFullProjectBuild` lança em algum step (provavelmente `executeAction file.create` por permissão de `project_files` table ou MCP scope) e `/api/onboarding:115` retorna 500 sem detalhe | Logar `err.stack` server-side + devolver `{error, code}` ao cliente | Saga pattern: cada step idempotente, retry automático, persistir estado parcial |
| 2 | **Crédito perdido em truncamento** | `/onboarding` legacy com data_domain longo (3 entidades+) → SaaS template gera ~5k tokens, maxTokens=4000 trunca → `extractHtml=''` → preview vazio mas `credits-=1` | `orchestrator/index.ts:312` debita incondicional | Mover `UPDATE credits` para **dentro de** `if (html)` ou após `safe.flags.includes('truncated')===false` | "Continuar geração" automático até fechar fence; alerta de tokens insuficientes |
| 3 | **maxTokens=4000** insuficiente para template SaaS | mesmo do #2 | Hardcode em `api/onboarding:138` e `api/projects/[id]/rebuild:104` | Aumentar para 8000 + warning se reply.endsWith não-fence | Streaming parcial + auto-continue |
| 4 | **Race no signin** | Login → push imediato; em rede lenta o RSC `/dashboard?_rsc=…` aborta (vi ERR_ABORTED 2× em logs do browser durante teste real) | Cookie ainda não propagou; primeira request RSC sobe sem session | `await router.refresh()` antes de push, ou usar Server Action | Usar Next 14 form action |
| 5 | **GitHub OAuth state expira em 10min** | Iniciar `/api/integrations/github/connect`, esperar 11min, completar | `cookies().set(STATE_COOKIE, …, maxAge:600)` em `connect/route.ts:30` | Aumentar para 30min ou regenerar com mensagem "sessão de auth expirou" | Trocar para PKCE / signed JWT com expiry maior |
| 6 | **Webhook GitHub liga ao primeiro `external_login`** | Dois usuários conectam o mesmo GitHub login (impossível por OAuth, mas linkado por `external_login`) | `webhook/route.ts:43` faz `LIMIT 1` | Resolver por `installation_id` ou `repository.owner.id` (numérico GitHub) | GitHub App + per-installation auth |
| 7 | **Bulk delete sem soft** | DELETE 50 projetos → permanente, sem confirmação backend | `bulk-delete/route.ts` aceita lista | Default: setar `archived=true`; deletar definitivo só após `archived` por 30d | Lixeira UI + restore |
| 8 | **`saveBuilderMeta` + `appendMessage` + `saveHtml`** sem transação | Falha de DB no meio deixa projeto sem html mas com mensagens — UI mostra "vazio" | `api/onboarding:151-159` chama em sequência, sem `BEGIN;...COMMIT;` | Wrap em `withTransaction(client => …)` | Outbox pattern para events |
| 9 | **Avatar 200KB base64** no JSON PATCH | enviar PNG malformado de 199KB → backend salva sem validar magic bytes | `api/account` (não inspecionado) provavelmente confia | Validar via `sharp` ou bytes header (`89 50 4e 47` PNG, etc.) | Subir para storage (S3/local) e guardar URL, não base64 inline |
| 10 | **Rate limit `onboarding`: 10/60s** | Spam click "Gerar app" abre 10 jobs LLM caros antes de bloquear | `RL_MAX=10`, `RL_WINDOW=60` | Reduzir para 3/60s na geração; ok pra preview | Fila com 1 job ativo por user |
| 11 | **Múltiplas abas no Builder** mesmo `?project=37` | Abrir 2 abas, gerar simultâneo → 2 chamadas LLM, 2 saveHtml — última sobrescreve, mensagens duplicadas | `appendMessage` insere sem versão; `saveHtml` UPDATE | Lock otimista (versão crescente) ou lockProject(id) com Redis | CRDT ou single-writer queue |
| 12 | **DevTools: alterar `credits` no localStorage** | Não há (créditos vêm do server) ✓ | — | — | — |
| 13 | **DevTools: chamar `/api/build` direto** com `model='ollama:gpt-4'` | Backend ignora e usa OLLAMA_MODEL ✓; mas grava `model` enviado em `llm_logs` (a confirmar) | `engine.generateProject` recebe modelo do server | Validar contra whitelist server-side antes de logar | API key system com scopes |
| 14 | **`/api/ai/stats`** público | `curl http://localhost:3183/api/ai/stats` → expõe métricas agregadas (tokens, providers usados) | Sem auth | Mover para `/api/admin/...` | Admin-only sempre |
| 15 | **Reload no meio do build** | F5 em `/app?project=N` durante a geração → projeto fica com mensagem do user mas sem assistant reply nem html | Sem heartbeat; sem job tracker | Persistir job em tabela `build_jobs(status)` + UI faz polling | Worker queue (BullMQ) |
| 16 | **Forgot-password rate-limit** | 5/IP/h e 3/email/h — sempre devolve 200 ✓ (anti-oracle correto) | `auth/forgot-password/route.ts` | — | Considerar shadow user-agent fingerprint |
| 17 | **Reset token brute force** | Token = 64 hex chars; `auth/reset` aceita 20 tentativas/IP/h | Espaço 16⁶⁴ — infactível mesmo sem rate-limit | Manter; documentar | Adicionar "tentativas erradas" → invalidar todos tokens do user |
| 18 | **Latência alta Ollama Cloud** | Modelo cloud `gemma3:27b-cloud` cold start 30-90s; `signal: AbortSignal.timeout(120_000)` ok mas UI fica "Gerando…" sem progresso | `core/ai/ollama.ts:80` | Mostrar timer + cancel button + skeleton estimado | Streaming SSE com tokens parciais |
| 19 | **`/api/projects/[id]/files/content?path=…`** | Path sem normalização: `?path=../../../etc/passwd` — provavelmente seguro pois é só lookup `WHERE path=$2` no DB, não FS access | `files/content/route.ts:35` | Validar path com regex `^[a-zA-Z0-9_\-./]+$` defensivo | — |
| 20 | **`forkPublicProject`** | Pode forkar projeto público várias vezes; sem dedup | Não bloqueia múltiplos forks | Adicionar `unique(forked_from_id, user_id)` | Botão "abrir meu fork" se já existe |
| 21 | **Stripe checkout sem auth** | `GET /api/billing/checkout?plan=pro` sem login → redirect para `/signup?plan=pro&checkout=1` ✓ | `checkout/route.ts:12` | OK | Trackear conversion funnel |
| 22 | **Webhook secret missing** → 503 | Sem `GITHUB_WEBHOOK_SECRET` env, webhook devolve 503 — GitHub vai marcar como "delivery failed" e parar | `webhook/route.ts:18` | OK no design; documentar onboarding | Detectar no `/admin/health` e alertar |

## Lista priorizada (top 5)

1. **Crédito perdido em truncamento** (#2) — bug financeiro direto, refunds reais
2. **Modular pipeline 500 silencioso** (#1) — onboarding "moderno" inutilizável
3. **Sem transação no save** (#8) — corrupção parcial silenciosa
4. **maxTokens=4000** (#3) — causa raiz de #2, fix barato
5. **`/api/ai/stats` público** (#14) — vazamento de telemetria
