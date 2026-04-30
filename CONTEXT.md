# Flow182 — Contexto Completo do Projeto

> **Última atualização:** 28/04/2026  
> **Status:** Fases 01-10 concluídas | Fases 11-30 em planejamento/execução  
> **Domínio:** https://flow182.avilaops.com

---

## 🎯 Visão Geral

**Flow182** é uma plataforma SaaS de construção de aplicações web através de IA conversacional. O projeto combina um **AI-powered builder** com **multi-engine support**, permitindo criar desde landing pages até sistemas complexos conversando com inteligência artificial.

### Diferenciais

- **AI Operating Layer próprio** (não é "wrapper de ChatGPT")
- **Multi-engine**: Web, 3D (A-Frame), GPU (WebGPU), Unity, Unreal
- **RAG inteligente** com memória contextual
- **MCP (Model Context Protocol)** para execução de ações
- **Orchestrator** que decide qual IA usar baseado em contexto
- **Templates pré-estruturados** (IA orquestra, não improvisa)

---

## 📦 Stack Tecnológico

### Frontend
- **Next.js 14** (App Router) + TypeScript
- **React 18** (Server Components + Client Islands)
- **Tailwind CSS** 3.4 (styling)
- **Lucide React** (ícones)

### Backend
- **Node.js** (Next.js API Routes)
- **PostgreSQL 18** (porta 5432)
- **Groq SDK** (Llama 3.3 70B)
- **Ollama** (Gemma 4, Mistral, etc.)

### Auth & Security
- **JWT** (jose + bcryptjs)
- **API Keys** com scopes
- **Rate limiting** por endpoint
- **CORS** configurado

### Deploy & Infra
- **PM2** (process manager)
- **GitHub Actions** (CI/CD)
- **Cloudflare** (DNS + SSL)
- **Hetzner** (servidor)
- **Nginx/Caddy** (reverse proxy)

### Dev Tools
- **TypeScript 5.6**
- **ESLint** + Next config
- **Vitest** (testes unitários)
- **PostCSS** + Autoprefixer

---

## 🏗️ Arquitetura do Sistema

### Camadas Principais

```
┌──────────────────────────────────────────────┐
│          APPS LAYER (UI/UX)                  │
│  Landing • Dashboard • Builder • Admin       │
└──────────────────────────────────────────────┘
                    ↓
┌──────────────────────────────────────────────┐
│          API LAYER (REST)                    │
│  /api/auth • /api/projects • /api/ai         │
└──────────────────────────────────────────────┘
                    ↓
┌──────────────────────────────────────────────┐
│          CORE LAYER                          │
│  Builder • AI • RAG • MCP • Orchestrator     │
└──────────────────────────────────────────────┘
                    ↓
┌──────────────────────────────────────────────┐
│          ENGINES LAYER                       │
│  Web • 3D • GPU • Unity • Unreal             │
└──────────────────────────────────────────────┘
                    ↓
┌──────────────────────────────────────────────┐
│          PLATFORM LAYER                      │
│  Providers • Backends • External Services    │
└──────────────────────────────────────────────┘
                    ↓
┌──────────────────────────────────────────────┐
│          INFRA LAYER                         │
│  DB • Cache • Logs • Rate Limit • Validation │
└──────────────────────────────────────────────┘
```

### AI Operating Layer (Arquitetura Crítica)

O Flow182 **não usa IA**, opera um **AI Operating Layer** com roteamento inteligente:

```
Apps Layer
    ↓
AI Gateway (única porta de entrada)
    ↓
AI Router (decisão: provider, modelo, modo)
    ↓
Context Builder (RAG + MCP tools + prompt)
    ↓
AI Registry (catálogo de providers)
    ↓
AI Providers (Ollama, Groq, OpenAI, etc.)
    ↓
Infraestrutura (Ollama Servers, APIs externas)
```

**Princípio:** Três eixos ortogonais nunca se misturam:
- **AI Layer** → como pensar (qual modelo)
- **Context Layer** → o que a IA vê (RAG, tools, memória)
- **Security Layer** → o que a IA pode (permissões, scopes)

---

## 📂 Estrutura de Pastas

```
d:\Projetos\Flow182/
├── src/
│   ├── app/                    # Next.js App Router (rotas)
│   │   ├── page.tsx            # Landing page
│   │   ├── signin/signup/      # Auth pages
│   │   ├── dashboard/          # Dashboard do usuário
│   │   ├── app/[id]/           # Builder (chat + preview)
│   │   ├── api/                # API Routes
│   │   │   ├── auth/           # Signup, signin, signout
│   │   │   ├── ai/             # Chat, conversations, stats
│   │   │   ├── projects/       # CRUD de projetos
│   │   │   ├── billing/        # Stripe webhooks, usage
│   │   │   ├── mcp/            # MCP actions
│   │   │   └── rag/            # RAG indexing
│   │   └── ...
│   ├── core/                   # Lógica de negócio central
│   │   ├── ai/                 # AI Layer (gateway, router, providers)
│   │   ├── builder/            # Templates, questionnaire, pipeline
│   │   ├── mcp/                # Model Context Protocol
│   │   ├── orchestrator/       # Decisão de qual IA usar
│   │   └── rag/                # RAG (indexer, search, embeddings)
│   ├── engines/                # Adapters para diferentes engines
│   │   ├── web/                # Next.js/React (produção)
│   │   ├── 3d/                 # A-Frame (preview)
│   │   ├── gpu/                # WebGPU/WGSL (preview)
│   │   ├── unity/              # Unity (scaffold)
│   │   └── unreal/             # Unreal (scaffold)
│   ├── modules/                # Módulos de negócio (auth, billing, etc.)
│   │   ├── auth/
│   │   ├── billing/
│   │   ├── projects/
│   │   ├── analytics/
│   │   ├── integrations/
│   │   └── marketing/
│   ├── platform/               # Platform client (backends/providers)
│   │   ├── backends/
│   │   ├── client.ts
│   │   └── types.ts
│   ├── components/             # React components
│   │   ├── ui/                 # Componentes base (Button, Input, etc.)
│   │   ├── builder/            # Builder UI
│   │   ├── projects/           # FileTree, FileViewer, Deployments
│   │   └── ...
│   ├── infra/                  # Infraestrutura (db, logs, rate-limit)
│   │   ├── db.ts
│   │   ├── crypto.ts
│   │   ├── email.ts
│   │   ├── rate-limit.ts
│   │   └── validation.ts
│   └── middleware.ts           # Next.js middleware (auth, CORS)
├── db/
│   └── schema.sql              # Schema PostgreSQL
├── docs/                       # Documentação completa
│   ├── Roadmap.md              # 30 fases planejadas
│   ├── Fase XX - *.md          # Specs de cada fase
│   ├── AI/                     # Arquitetura AI Layer
│   │   ├── ARQUITETURA.md
│   │   ├── CAMADAS.md
│   │   ├── CONTEXT_BUILDER.md
│   │   ├── INFRA.md
│   │   └── REGRAS.md
│   └── Builder/                # Specs do Builder UI
│       ├── CHAT_PLAYBOOK.md
│       ├── GOVERNANCA.md
│       └── TEMPLATE_SAUDE_PET.md
├── scripts/                    # Scripts utilitários (DB, migrations, etc.)
├── deploy/                     # Configs de deploy (Caddyfile, README)
├── test/                       # Testes (Vitest)
├── .github/workflows/          # CI/CD (deploy.yml)
├── ecosystem.config.cjs        # PM2 config
├── package.json
├── tsconfig.json
├── next.config.js
├── tailwind.config.ts
└── vitest.config.ts
```

---

## 🗄️ Schema do Banco de Dados

### Tabelas Principais

#### `users`
```sql
id, email, name, password_hash, plan (free/pro/business),
credits, avatar_url, created_at, updated_at
```

#### `projects`
```sql
id, user_id, slug, name, description, theme,
status (draft/deployed), preview_url, thumbnail,
is_public, engine_kind (web/3d/gpu/unity/unreal),
created_at, updated_at
```

#### `project_files`
```sql
id, project_id, path, content, language (tsx/css/json),
created_at, updated_at
UNIQUE(project_id, path)
```

#### `chat_messages`
```sql
id, project_id, role (system/user/assistant),
content, attachments (jsonb), files_changed (jsonb),
tokens, created_at
```

#### `engine_artifacts`
```sql
id, project_id, user_id, engine_kind, artifact_kind,
name, content, content_type, external_url,
metadata (jsonb), status, model, tokens, created_at
```

#### `integrations`
```sql
id, user_id, provider (github/stripe/hetzner),
config (jsonb), enabled, created_at
```

#### `waitlist`, `leads`
Marketing/vendas (emails, UTM tracking, lead scoring)

---

## 🚀 Features Principais

### 1. Builder Conversacional

- Chat com IA para criar apps
- Preview em tempo real (iframe)
- Histórico de mensagens persistente
- Anexos (imagens, PDFs, código)
- Múltiplos temas visuais

### 2. Templates Pré-estruturados

**IA SEMPRE começa de um template:**
- **SaaS padrão**: Auth + Dashboard + Billing + CRUD + Multi-tenant
- **Landing Page**: Hero + Pricing + CTA + SEO
- **ERP básico**: Usuários + Permissões + Logs + Módulos

**Blocos reutilizáveis (Component Library):**
- UI: Navbar, Sidebar, Table, Modal, Forms
- Backend: CRUD generator, Upload handler, Webhook, Queue worker
- Infra: Auth middleware, Rate limit, Logs

### 3. Multi-Engine Support

| Engine | Status | createProject | generateComponent | build | deploy |
|--------|--------|---------------|-------------------|-------|--------|
| **web** | ✅ production | ✅ | ❌ (fluxo próprio) | ✅ | ✅ |
| **3d** (A-Frame) | 🟡 preview | ✅ | ✅ | ✅ | delegate web |
| **gpu** (WebGPU) | 🟡 preview | ✅ | ✅ | ✅ | delegate web |
| **unity** | 🔵 scaffold | ✅ | ✅ | placeholder | placeholder |
| **unreal** | 🔵 scaffold | ✅ | ✅ | placeholder | placeholder |

### 4. RAG (Retrieval-Augmented Generation)

- Indexação de builtins (docs, templates, blocos)
- Busca lexical (keywords)
- Busca semântica (embeddings) — **stub**, Fase 11
- Context injection no prompt

### 5. MCP (Model Context Protocol)

**Actions disponíveis:**
- `db_query`: consultar banco
- `github_push`: deploy no GitHub
- `hetzner_deploy`: deploy no Hetzner
- `create_calendar_event`: (placeholder)
- `send_email`: (placeholder)

**Validação + Execução:**
- Schema validation (Zod-like)
- Permission check
- Audit log (tracking de ações)

### 6. Orchestrator (Fase 04)

Decide qual IA usar baseado em:
- Tipo de request (chat, edit, agent)
- Contexto da app (Platform, Flow182, Instagram)
- Política de custo/latência
- Modelo disponível (Gemma 4, Llama 3.3, Mistral)

### 7. Billing & Credits

- Planos: **Free** ($0, 50 créditos) | **Pro** ($29/mês) | **Business** ($99/mês)
- Integração com **Stripe** (webhooks, checkout, usage)
- Tracking de tokens/créditos por request
- **Fase 12-13:** sistema real de tokens + overage

### 8. Integrações

- **GitHub**: OAuth + deploy via SSH
- **Stripe**: pagamentos + webhooks
- **Hetzner**: deploy de VPS via API
- **Email**: Nodemailer (SMTP)

---

## 🔐 Autenticação & Segurança

### Auth Flow

1. **Signup**: `POST /api/auth/signup` → cria user + JWT
2. **Signin**: `POST /api/auth/signin` → valida password + retorna JWT
3. **Session**: JWT em httpOnly cookie (`flow182_session`)
4. **Middleware**: `src/middleware.ts` protege rotas `/app/*`, `/dashboard/*`, `/api/*`

### API Keys

- Geradas por usuário (`api_keys` table)
- Scopes: `*`, `engines`, `mcp`, `rag`, `builder`
- Rate limit por key
- Header: `Authorization: Bearer sk_xxx`

### Permissões

- **User roles**: free, pro, business
- **Scopes**: cada endpoint valida scope da API key
- **Ownership**: `user_id` check em todos os CRUDs

---

## 📊 Observabilidade

### Logs

- Estruturados (JSON)
- Níveis: `info`, `warn`, `error`
- Storage: `logs/chat/`, `logs/memory/`

### Métricas

- Tracking de tokens por request
- Latência de IA (tempo de resposta)
- Taxa de sucesso/erro por provider
- **Fase 17:** OpenTelemetry (trace + spans)

### Rate Limiting

- Por API key: 60 req/min (padrão)
- Por IP: 100 req/min
- Storage: in-memory Map (dev) / Redis (prod futuro)

---

## 🚢 Deploy & CI/CD

### Pipeline

1. **Push em `main`** → GitHub Actions
2. **Build**: `npm run build` (Next.js standalone)
3. **Tarball**: `.next/` + `public/` + `package.json` + `node_modules/`
4. **SSH upload** → `/opt/root/avilaops/flow182/releases/{timestamp}/`
5. **Symlink**: `/opt/root/avilaops/flow182/current` → release atual
6. **PM2 reload**: zero-downtime

### PM2 Config (`ecosystem.config.cjs`)

```js
{
  name: 'flow182',
  script: 'server.js',
  cwd: '/opt/root/avilaops/flow182/current',
  instances: 1,
  exec_mode: 'fork',
  max_memory_restart: '512M',
  out_file: '/var/log/flow182/out.log',
  error_file: '/var/log/flow182/err.log'
}
```

### Ambientes

- **Dev**: `localhost:3182` (hot reload)
- **Staging**: (não configurado ainda)
- **Prod**: `flow182.avilaops.com` (PM2 + Cloudflare)

---

## 📝 Convenções de Código

### TypeScript

- **Strict mode** ativado
- **Path aliases**: `@/*` → `./src/*`
- **ESM**: `module: "esnext"`, `target: "ES2022"`

### Padrões

- **Componentes**: PascalCase (`FileTree.tsx`)
- **Funções**: camelCase (`getUserById`)
- **Constantes**: UPPER_SNAKE_CASE (`DEFAULT_MODEL`)
- **Tipos/Interfaces**: PascalCase com `I` prefix evitado

### Commits

- **Engines Sector**: `[Engines] descrição`
- **Core**: `[Core] descrição`
- **Harness UI**: `[Harness] descrição`
- **Fix**: `fix: descrição`
- **Feature**: `feat: descrição`

### Testes

- **Vitest** para unit tests
- Arquivo: `*.test.ts` ao lado do código
- `npm run test` (CI) ou `npm run test:watch` (dev)

---

## 🗺️ Roadmap (30 Fases)

### ✅ Concluídas (Fases 01-10)

1. **Core/Builder** — Templates, blocos, pipeline
2. **RAG** — Indexação, busca (sem embeddings reais)
3. **MCP** — Actions (db, github, hetzner)
4. **Orchestrator** — Roteamento de IA
5. **Engines** — Abstração multi-engine (web funcional)
6. **Deploy** — Automático (GitHub + Hetzner)
7. **Status/Observability** — Logs estruturados
8. **Testes** — Vitest (5 arquivos)
9. **UI Builder** — Files, Deployments, Chat
10. **Onboarding** — Questionário modular

### 🚧 Em Progresso (Fases 11-20)

| # | Nome | Prioridade | Status |
|---|------|------------|--------|
| 11 | Embeddings reais | 🔥 alto | TODO |
| 12 | AI usage real (tokens + custo) | 🔥 alto | TODO |
| 13 | Credit system | 🔥 alto | TODO |
| 14 | Multi-LLM | 🔥 alto | TODO |
| 15 | Router de IA | 🔥 alto | TODO |
| 16 | Cache inteligente | médio | TODO |
| 17 | Observability (trace) | 🔥 alto | TODO |
| 18 | Testes de verdade | médio | TODO |
| 19 | Harden API | médio | TODO |
| 20 | Share/Explore viral | 🔥 alto | TODO |

### 📅 Futuras (Fases 21-30)

21. Refatorar engines
22. Deploy real robusto
23. Billing avançado (overage)
24. Onboarding otimizado
25. Analytics de produto
26. Template marketplace
27. Versionamento de projetos
28. Performance geral
29. Segurança (LLM Guard, LGPD)
30. Multi-tenant

**Ordem recomendada:** `11 → 12 → 13 → 14 → 15 → 17 → 20`

---

## 🔧 Desenvolvimento Local

### Requisitos

- Node.js 18+
- PostgreSQL 18 (porta 5432)
- Git

### Setup

```bash
# 1. Clone
git clone https://github.com/avilainc/flow182.git
cd flow182

# 2. Instale dependências
npm install

# 3. Configure .env.local
cp .env.example .env.local
# Preencher:
# - DATABASE_URL=postgresql://flow182:flow182_dev@localhost:5432/flow182
# - GROQ_API_KEY=xxx
# - NEXTAUTH_SECRET=xxx
# - STRIPE_SECRET_KEY=xxx

# 4. Inicialize o banco
npm run db:init
# ou manualmente:
# psql -U flow182 -h localhost -p 5432 -d flow182 -f db/schema.sql

# 5. Rode dev server
npm run dev
# http://localhost:3182
```

### Scripts Úteis

```bash
npm run dev          # Dev server (porta 3182)
npm run build        # Build de produção
npm run start        # Roda build (porta 3182)
npm run lint         # ESLint
npm run test         # Vitest (run once)
npm run test:watch   # Vitest (watch mode)
npm run probe:llm    # Testa conexão com Ollama/Groq
```

---

## 📚 Documentação de Referência

### Docs Essenciais

- **`docs/Roadmap.md`** — 30 fases, status, dependências
- **`docs/AI/ARQUITETURA.md`** — AI Operating Layer canônico
- **`docs/AI/CAMADAS.md`** — Papel de cada camada (Gateway, Router, etc.)
- **`docs/Builder/CHAT_PLAYBOOK.md`** — Como funciona o chat do builder
- **`README.md`** — Quick start

### Specs por Fase

- `docs/Fase 01 - Core ou Builder` — Templates, blocos, pipeline
- `docs/Fase 02 - RAG.md` — Indexação, busca
- `docs/Fase 03 - MCP.md` — Model Context Protocol
- `docs/Fase 04 - Orchestrador.md` — Roteamento de IA
- `docs/Fase 05 - Engines.md` — Multi-engine support
- ... (até Fase 30)

---

## 🎨 UI/UX

### Landing Page (`/`)

1. **Hero** com prompt input → signup com ideia salva (funil)
2. **Social proof**: 12.4k builders, 47k apps, 5★
3. **Features**: 6 pilares (IA, Preview, Anexos, Temas, Integrações, Deploy)
4. **Showcase**: apps reais
5. **Testimonials**: 3 quotes
6. **Pricing**: Free $0 / Pro $29 / Business $99
7. **FAQ**: quebra objeções
8. **CTA final**: trial sem cartão

### Dashboard (`/dashboard`)

- Lista de projetos do usuário
- Botão "Novo projeto" → onboarding
- Cards com thumbnail, nome, status, última modificação

### Builder (`/app/[id]`)

- **Chat pane** (esquerda): mensagens com IA, input, anexos
- **Preview pane** (direita): iframe do app em tempo real
- **Files tab**: árvore de arquivos + conteúdo
- **Deployments tab**: lista de deploys + botão "Deploy agora"

### Onboarding (`/onboarding`)

6 níveis de perguntas:
1. Tipo (Landing / SaaS / Sistema interno / App com IA)
2. Objetivo (Vender / Gerenciar dados / Automatizar / Produto SaaS)
3. Funcionalidades (Login? Pagamento? Dashboard? Integrações?)
4. Complexidade (Nº usuários? Multi-tenant? Roles?)
5. Design (Minimalista / Moderno / Corporativo? Referência?)
6. Dados (Que tipo? Relatórios?)

---

## 🚨 Regras de Ouro

### Arquitetura

1. **IA Layer** decide "como pensar" (qual modelo)
2. **Context Layer** decide "o que a IA vê" (RAG, tools)
3. **Security Layer** decide "o que a IA pode" (permissões)
4. **Nunca misturar essas responsabilidades** em uma camada

### Templates

- IA **SEMPRE** começa de um template
- Não deixar IA decidir stack/arquitetura
- Templates são blueprints fixos, não sugestões

### Commits

- **Engines Sector**: prefix `[Engines]`, NUNCA `git add .`
- Sempre `git status --short` antes de stage
- Build lock: tsc verde, testes passando, CI verde

### Deploy

- Zero-downtime com PM2 reload
- Sempre testar em staging antes de prod (quando staging existir)
- Rollback via symlink `/opt/root/avilaops/flow182/current` → release anterior

---

## 🐛 Troubleshooting

### Erro de conexão com PostgreSQL

```bash
# Verificar se PostgreSQL está rodando
netstat -an | findstr 5432

# Testar conexão
psql -U flow182 -h localhost -p 5432 -d flow182
# Senha: flow182_dev
```

### Ollama não responde

```bash
# Testar conexão
node scripts/probe-llm.mjs

# Verificar logs do Ollama
# (depende da instalação)
```

### Build falha

```bash
# Limpar cache
rm -rf .next
npm run build

# Verificar tipos
npx tsc --noEmit
```

### Testes falhando

```bash
# Rodar testes individuais
npm run test -- src/core/builder/pipeline.test.ts

# Modo watch
npm run test:watch
```

---

## 📞 Contatos & Links

- **GitHub**: https://github.com/avilainc/flow182
- **Produção**: https://flow182.avilaops.com
- **Docs internas**: `docs/`
- **Slack**: (não configurado)
- **Notion**: (não configurado)

---

## 📜 Licença

Proprietário — AvilaOps © 2026

---

**Este documento é a referência canônica do projeto Flow182.**  
Mantenha-o atualizado conforme o sistema evolui. ✨
