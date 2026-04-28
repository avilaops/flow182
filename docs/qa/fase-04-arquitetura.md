# Fase 04 — Revisão arquitetural

## Diagrama atual (textual)

```
                          ┌─────────────────────┐
                          │  src/app (Next 14)  │
                          │   App Router pages  │
                          └──────────┬──────────┘
                                     │
       ┌─────────────────────────────┼─────────────────────────────┐
       │                             │                             │
       v                             v                             v
 ┌───────────┐               ┌──────────────┐              ┌─────────────┐
 │  /api/*   │               │  components/ │              │  /chat      │
 │  routes   │               │  shared UI   │              │ (anon LLM)  │
 └─────┬─────┘               └──────────────┘              └──────┬──────┘
       │                                                          │
       v                                                          v
 ┌─────────────────────────────────────────────────────────────────────┐
 │                          src/modules/*                              │
 │   auth · projects · billing · integrations · analytics             │
 └─────────────────────────┬───────────────────────────────────────────┘
                           │
                           v
 ┌─────────────────────────────────────────────────────────────────────┐
 │                            src/core/*                               │
 │  ai/ (groq, ollama, llm-guard, llm-log, layer/*, context, security) │
 │  ai/layer/  ← nova abstração com providers + fallback chain         │
 │  builder/  (questionnaire, pipeline, templates, blocks, skeletons)  │
 │  orchestrator/ (runFullProjectBuild MODULAR + buildApp LEGACY)      │
 │  mcp/ (file.create, project.deploy, etc.)                           │
 │  engines/ (web adapter — outras placeholders)                       │
 │  rag/ (retrieve, embed)                                             │
 │  observability/                                                     │
 └─────────────────────────┬───────────────────────────────────────────┘
                           │
                           v
 ┌─────────────────────────────────────────────────────────────────────┐
 │                       src/infra/*                                   │
 │   db (pg pool) · rate-limit · log · email · validation              │
 └─────────────────────────────────────────────────────────────────────┘
                           │
                           v
 ┌─────────────────────────────────────────────────────────────────────┐
 │  Postgres (migrations, projects, users, sessions, llm_logs,        │
 │  engine_artifacts, project_files, deployments, integrations, ...)   │
 └─────────────────────────────────────────────────────────────────────┘
```

## Sinais observados

| Sinal | Evidência | Impacto |
|---|---|---|
| **Dois orchestrators paralelos** | `buildApp` (legacy chat) e `runFullProjectBuild` (modular) no mesmo `src/core/orchestrator/index.ts` | Lógica duplicada de auth, RL, classify, persist; manutenção dobrada |
| **Duas camadas de provider AI** | `core/ai/ollama.ts` (legacy direto) + `core/ai/layer/providers/ollama-provider.ts` (com fallback chain) | `/api/onboarding` usa `getPlatform().complete` (layer); `/chat` usa layer; `/api/build`→orchestrator usa engine.generateProject que vai por outro caminho. **3 entradas para o mesmo modelo** |
| **`SYSTEM_PROMPT_BUILDER` em `core/ai/groq.ts`** | Nome contém "groq" mas projeto roda Ollama. Vestígio de migration | Confusão para novos devs |
| **`extractHtml` duplicado** | **4 lugares** (corrigido auditoria): `api/onboarding/route.ts:23`, `api/projects/[id]/rebuild/route.ts:22`, `app/app/BuilderClient.tsx:174`, `engines/web/adapter.ts:26` | Inconsistência potencial se um for atualizado |
| **`parseId` duplicado** | Em todas as rotas `[id]` | Trivial mas multiplica boilerplate |
| **Frontend faz orquestração** | `BuilderClient.tsx` decide qual API chamar (build vs rebuild), preserva estado, faz extração de html via regex local também | Lógica de domínio no client |
| **`/chat` paralelo ao auth** | `userId` em `localStorage`; chat tem histórico próprio em `conversations` table — não conectado a `projects` | Dois subsistemas de "conversa com IA" |
| **`modules/projects` mistura** read/write/billing-aware/admin | `listUserProjects`, `forkPublicProject`, `getManyProjectsExport`, `setProjectArchived`, `deleteManyProjects`, `recordDeployment` | Arquivo gigante; sem CQRS |
| **MCP** | `core/mcp/executeAction({type, userId, projectId, payload})` — bom. Usado em `file.create`, `project.deploy` | OK; ampliar |
| **Engines não-web placeholder** | Memory mostra adapters 3d/gpu/unity/unreal preparados em `avilainc/platform`; aqui no Flow182 não vi `core/engines/*` real. | OK se Flow182 é só web |
| **Rate-limit storage** | `infra/rate-limit.ts` provavelmente in-memory ou Redis (não inspecionei) | Se in-memory, resetará a cada deploy / multi-instância falha |
| **Cache LLM** | `getCachedReply/setCachedReply` no orchestrator — bom | Cache key precisa documentação clara |
| **RAG** | `core/rag/retrieve` chamado dentro de `buildApp` | Best-effort; se cair, segue silencioso ✓ |

## Débitos arquiteturais (ordenados por impacto)

1. **Unificar orquestradores** (alto). Um único `orchestrate({mode: 'chat'|'wizard'|'modular', …})` retornando `BuildResult`. Eliminar duplicação de auth/RL/classify.
2. **Unificar camada AI** (alto). Manter só `core/ai/layer/*` com providers; deletar `core/ai/ollama.ts` legacy. Renomear `groq.ts` → `prompts.ts`.
3. **Camada `infra/route-helpers`** (alto, esforço baixo). `withAuth`, `withProjectOwner`, `withRateLimit`, `parseProjectId`. Reduz ~30% do código de routes.
4. **Quebrar `modules/projects`** (médio). Sub-pacotes: `read`, `write`, `archive`, `share`, `export`, `deploy`, `analytics`.
5. **Transações** (médio). Todo handler que faz >1 INSERT/UPDATE precisa de `withTransaction`.
6. **Job system** (médio). Builds longos (>2s) deveriam virar jobs assíncronos: `POST /api/build` retorna `{jobId}`, UI faz SSE/polling. Hoje é tudo síncrono com `maxDuration:60`.
7. **Storage** (médio). Avatares, glb, gltf, wgsl em data-URL ou base64 não escalam. Mover para storage abstraction.
8. **Schema validation** (médio). Adotar Zod em `parseChatBody`-style para todos os bodies. Hoje é manual em vários lugares.
9. **Frontend dumb** (baixo). Mover decisão "build vs rebuild" para o backend. Cliente envia `{intent: 'create'|'iterate'}` e backend escolhe.
10. **Single source of plans** (baixo). `modules/billing/plans.ts` deve ditar landing copy, billing UI e checkout.
11. **`/chat` integrar ou deprecar** (baixo). Hoje é janela de demonstração paralela; ou vira "playground anônimo" oficial ou some.
12. **Observability rolling em memória** (baixo). `getAiStats` mantém últimos 1000 events em RAM — perde no restart, não escala em multi-instância. Persistir em DB.

## Diagrama V2 proposto

```
src/app (UI thin)
   │
   v
src/api/* ─── infra/route-helpers (withAuth/withRL/withOwner/withTx)
   │
   v
src/usecases/*   (1 caso de uso = 1 arquivo)
   │   create-project, iterate-project, deploy, fork, ...
   v
src/core/ (domain)
   ├── ai/        (provider chain único)
   ├── builder/   (templates, blocks, classifier)
   ├── orchestrator/ (1 só, parametrizado por mode)
   ├── mcp/
   └── engines/
   │
   v
src/infra/* (db, queue, cache, storage, log, rl, email)
```

Princípios:
- Routes finos, casos de uso testáveis sem HTTP.
- 1 entrypoint AI; 1 entrypoint orchestrator.
- Tudo com >1 escrita roda em transação.
- Long jobs → fila + SSE.
