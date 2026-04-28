# Fase 05 — Consistência entre projetos

> ⚠️ **Nota de escopo — LER ANTES DE USAR**: O usuário escolheu "Apenas Flow182"
> como foco da sessão. Este relatório usa o conhecimento documentado nas
> memórias do agente sobre `insta`, `platform` e `painel-admin` (sob owner
> `avilainc`). **NÃO foi inspecionado o código desses outros workspaces**.
>
> Tudo que não é sobre Flow182 deve ser tratado como **hipótese a validar**
> abrindo cada workspace separadamente. Veja [AUDITORIA.md § Fase 05](AUDITORIA.md).

## Matriz de conceitos

| Conceito | flow182 (auditado) | insta (inferido) | platform (memórias) | painel-admin (memórias) | Divergência | Proposta unificada |
|---|---|---|---|---|---|---|
| **Auth** | Sessão própria (`createSession` em `users`+`sessions`); Postgres direto | provável JWT/NextAuth | NextAuth/sessão (engines não tocam) | OAuth + admin allowlist | Cada app tem stack diferente; cookies separados | **`@avilainc/auth`** package único; cookie `__session` em `*.avilainc` |
| **DB porta** | `5432` (default) | 5432 | 5432 (memória confirmou) | 5432 | OK | — |
| **Provider AI** | Ollama (gemma3:4b) único; layer com fallback opcional | desconhecido | Engines (multi-engine adapters) | Painel admin tem AI features expandidas | Provider config local em cada app | **`@avilainc/ai`** com providers + fallback chain comum |
| **Rate limit** | `infra/rate-limit.ts` (in-memory ou Redis) | provável próprio | provável próprio | provável próprio | 4 implementações em paralelo | Lib única + Redis compartilhado |
| **Schema multi-tenant** | `users` simples, sem org/workspace | desconhecido | n/a (engines) | desconhecido | Não há `organizations` em flow182; "Business" plano fala em "workspaces de equipe" sem código | Tabela `organizations` global, `users.organization_id` |
| **Plans/Billing** | Stripe em BRL (Pro 29, Business 99); 50/1000/5000 mensagens | desconhecido | engines maturity tabela (não cobra) | painel cobra? | Não-cross | Centralizar em `@avilainc/billing` com Stripe Customer Portal multi-tenant |
| **GitHub OAuth** | App Flow182 dedicado (`flow182_gh_oauth_state`) | provável outra app | engines pode usar | n/a | 2-3 GitHub Apps separadas | 1 GitHub App "Avila" + permissions per scope |
| **Engines** | Só web (HTML único + iframe preview) | n/a | 5 engines (web/3d/gpu/unity/unreal/simulation) maduros | n/a | Flow182 não importa nada de platform/engines | Quando Flow182 quiser 3d/gpu/etc, consumir `platform/api/v1/engines/*` (já há 36 endpoints prontos) |
| **Deploy** | `recordDeployment(provider: github|hetzner)` no próprio app | desconhecido | engines tem `deploy()` genérico | n/a | Cada app reimplementa | **`@avilainc/deploy`** com `recordDeployment(targetProvider)` |
| **Logs LLM** | `llm_logs` table local | desconhecido | logs próprios | `ai audit persistente` (memória painel) | 3+ tabelas separadas com mesma forma | Schema unificado `llm_calls` em DB compartilhado |
| **Embeddings/RAG** | `core/rag/retrieve` (best-effort) | desconhecido | engines tem artifacts mas RAG? | painel tem AI Insights (memória) | Cada um indexa o seu | Vetor store compartilhado (pgvector + namespace por app) |
| **Cache LLM** | `getCachedReply/setCachedReply` no orchestrator | desconhecido | desconhecido | desconhecido | — | Cache shared (Redis) com `app:` prefix |
| **Métricas / observability** | `getAiStats` rolling 1000 in-memory | provável próprio | engines não tem | dashboards próprios | Sem agregação global | Pipeline `events → ClickHouse/Tinybird` cross-app |
| **Slugs de projeto** | `projects.slug` único por user | n/a | engines `projects.slug` (memória) | n/a | Mesma tabela `projects` ou separadas? Memória diz `projects.engine_kind` em platform | Padrão: namespacing `app:projectKind:slug` |
| **Webhook GitHub** | Linka por `external_login` (frágil) | desconhecido | engines pode receber | desconhecido | 4 endpoints distintos | Hub único `webhooks.avilainc/<app>/<provider>` |
| **Idiomas/locale** | pt-BR hardcoded | provável idem | engines API EN | painel pt-BR | Mistura | i18n compartilhado |

## Divergências mais perigosas

1. **Auth fragmentado** — usuário precisa cadastro separado em cada app. Quebra cross-sell.
2. **GitHub Apps separados** — usuário conecta 3-4× a mesma conta.
3. **Stack AI duplicada** — mesmo bug de truncamento (Fase 03 #2) provavelmente existe nos outros apps.
4. **Engines do `platform` ignoradas pelo Flow182** — `Flow182` poderia oferecer "criar app 3D/WebGPU" usando os 36 endpoints já prontos do platform; hoje só faz HTML.
5. **`projects.slug` colide entre apps** — se algum dia houver tabela compartilhada, uniqueness falha.

## Sincronização sugerida

- **Eventos via outbox**: cada app emite `user.created`, `project.created`, `deployment.success` num tópico cross-app.
- **Identity provider único** (avilainc.id) — SSO entre Flow182, insta, platform, painel.
- **Catálogo único de planos** com Stripe products compartilhados.
- **Engines como microserviço externo** consumido pelo Flow182 quando o template escolhido for não-web.

## Proposta de arquitetura multi-app V2

```
                    ┌──────────────────────────┐
                    │  avilainc.id (SSO)       │
                    │  Stripe Customer Master  │
                    │  GitHub App único        │
                    └──────────────┬───────────┘
                                   │
        ┌──────────────────────────┼──────────────────────────┐
        v                          v                          v
   ┌─────────┐               ┌──────────┐              ┌─────────────┐
   │ Flow182 │ ─ engines? ─→ │ platform │              │ painel-admin│
   │ (web)   │               │ (engines)│              │  (admin)    │
   └─────────┘               └──────────┘              └─────────────┘
        │                          │                          │
        └──────────────┬───────────┴──────────────┬───────────┘
                       v                          v
                ┌─────────────┐            ┌─────────────┐
                │  shared DB  │            │  Redis cache│
                │  (vetor +   │            │  + rate-lim │
                │   logs LLM) │            └─────────────┘
                └─────────────┘
```
