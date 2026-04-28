# Flow182 - Status do Projeto
> **Última atualização:** 28/04/2026 às 16:57  
> **Commit atual:** 7bd9800

---

## ✅ O que está pronto

### Infraestrutura de Deploy
- ✅ GitHub Actions workflow configurado ([.github/workflows/deploy.yml](/.github/workflows/deploy.yml))
- ✅ Nginx config atualizada para porta 3183
- ✅ Servidor Hetzner identificado: `178.104.195.66`
- ✅ Chave SSH configurada localmente (`C:\Users\Administrador\.ssh\hetzner_new`)
- ⚠️ **Secrets do GitHub NÃO configurados** (ver [deploy/SETUP_SECRETS.md](/deploy/SETUP_SECRETS.md))

### Migrations de Banco
✅ **12 migrations** prontas em `src/db/migrations/`:
1. `002_integrations.sql` - Integrações (GitHub, etc.)
2. `002_integrations_recreate.sql` - Recriação de integrações
3. `003_projects_builder_meta.sql` - Metadados do builder
4. `004_mcp_actions.sql` - Ações MCP (Model Context Protocol)
5. `005_project_files.sql` - Arquivos dos projetos
6. `006_rag_documents.sql` - Documentos RAG (Retrieval-Augmented Generation)
7. `007_deployments.sql` - Histórico de deploys
8. `008_billing.sql` - Sistema de billing/créditos
9. `009_oauth_users.sql` - OAuth GitHub
10. `010_analytics_and_cache.sql` - Analytics + cache
11. `011_projects_archived.sql` - Projetos arquivados
12. `012_ai_conversations.sql` - Conversas com IA

### API Endpoints (59 rotas funcionais)

#### Auth (6 endpoints)
- `POST /api/auth/signup` - Criar conta
- `POST /api/auth/signin` - Login
- `POST /api/auth/signout` - Logout
- `POST /api/auth/forgot-password` - Recuperar senha
- `POST /api/auth/reset-password` - Resetar senha
- `GET /api/auth/github/start` - Iniciar OAuth GitHub
- `GET /api/auth/github/callback` - Callback OAuth GitHub

#### Projects (18 endpoints)
- `GET /api/projects` - Listar projetos do usuário
- `POST /api/projects` - Criar projeto
- `GET /api/projects/[id]` - Detalhes do projeto
- `PATCH /api/projects/[id]` - Atualizar projeto
- `DELETE /api/projects/[id]` - Deletar projeto
- `POST /api/projects/[id]/rebuild` - Rebuild com IA
- `POST /api/projects/[id]/deploy` - Deploy para Hetzner
- `GET /api/projects/[id]/deploy` - Listar deploys
- `GET /api/projects/[id]/activity` - Log de atividades
- `GET /api/projects/[id]/files` - Listar arquivos
- `GET /api/projects/[id]/files/content` - Conteúdo de arquivo
- `GET /api/projects/[id]/export` - Exportar projeto (.zip)
- `POST /api/projects/[id]/duplicate` - Duplicar projeto
- `POST /api/projects/[id]/archive` - Arquivar projeto
- `POST /api/projects/fork` - Fork de projeto público
- `POST /api/projects/import` - Importar projeto
- `POST /api/projects/bulk-delete` - Deletar em lote
- `POST /api/projects/bulk-archive` - Arquivar em lote
- `POST /api/projects/bulk-export` - Exportar em lote

#### AI (6 endpoints)
- `GET /api/ai/chat` - Healthcheck AI
- `POST /api/ai/chat` - Chat com IA (pipeline completo)
- `POST /api/ai/chat/stream` - Chat streaming
- `GET /api/ai/conversations` - Listar conversas
- `POST /api/ai/conversations` - Nova conversa
- `GET /api/ai/conversations/[id]` - Detalhes da conversa
- `DELETE /api/ai/conversations/[id]` - Deletar conversa
- `GET /api/ai/stats` - Stats AI (admin only)

#### Builder (5 endpoints)
- `POST /api/build` - Build from-scratch (orchestrator)
- `POST /api/build/full` - Build completo com deploy
- `POST /api/onboarding` - Onboarding guiado
- `GET /api/onboarding/schema` - Schema do questionário
- `POST /api/onboarding/preview` - Preview do onboarding

#### MCP (3 endpoints)
- `POST /api/mcp/execute` - Executar ação MCP
- `GET /api/mcp/actions` - Histórico de ações

#### RAG (2 endpoints)
- `GET /api/rag/search` - Buscar na memória RAG
- `POST /api/rag/reindex` - Reindexar documentos

#### Integrações (5 endpoints)
- `GET /api/integrations/github` - Status GitHub
- `DELETE /api/integrations/github` - Desconectar GitHub
- `GET /api/integrations/github/connect` - URL de conexão
- `GET /api/integrations/github/callback` - Callback OAuth
- `POST /api/integrations/github/webhook` - Webhook GitHub
- `POST /api/integrations/github/actions/create-issue` - Criar issue

#### Billing (2 endpoints)
- `POST /api/billing/webhook` - Webhook Stripe
- `GET /api/billing/usage` - Uso atual

#### Outros (12 endpoints)
- `GET /api/health` - Healthcheck
- `GET /api/models` - Modelos disponíveis
- `POST /api/contact` - Formulário de contato
- `POST /api/waitlist` - Lista de espera
- `GET /api/account` - Dados da conta
- `PATCH /api/account` - Atualizar conta
- `DELETE /api/account` - Deletar conta
- `GET /api/me/llm-logs` - Logs LLM do usuário

---

## ❌ O que NÃO está pronto

### 1. Versionamento `/v1/` da API
⚠️ **Todas as rotas são `/api/*` sem versionamento.**

Para adicionar `/v1/`:
- Criar estrutura `src/app/api/v1/`
- Migrar endpoints críticos para `/api/v1/*`
- Manter `/api/*` como alias (backward compatibility)
- Documentar breaking changes entre versões

**Sugestão de prioridade para migrar:**
1. `/api/v1/projects` (CRUD)
2. `/api/v1/ai/chat` (core do produto)
3. `/api/v1/build` (builder)
4. `/api/v1/deploy` (deploy)

### 2. GitHub Secrets não configurados
⚠️ **Deploy vai falhar enquanto secrets não forem configurados.**

**Ação necessária:** Seguir instruções em [deploy/SETUP_SECRETS.md](/deploy/SETUP_SECRETS.md)

Secrets obrigatórios:
- `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`
- `DATABASE_URL`, `PG_SUPERPASSWORD`
- `JWT_SECRET`, `ENCRYPTION_KEY`
- `GROQ_API_KEY`, `OLLAMA_API_KEY`
- `GH_OAUTH_CLIENT_ID`, `GH_OAUTH_CLIENT_SECRET`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ZONE_ID`

### 3. Tests (zero cobertura)
❌ Não há testes automatizados. Criar:
- `vitest` para unit tests
- Smoke tests dos endpoints críticos
- Integration tests (DB)

---

## 🚀 Próximos passos

### Imediato (bloqueantes)
1. **Configurar secrets no GitHub** ([instruções](deploy/SETUP_SECRETS.md))
2. **Testar deploy** (`git push origin main` → monitorar via `gh run watch`)
3. **Validar que servidor sobe** (acessar https://flow182.avilaops.com)

### Curto prazo (melhoria)
1. **Criar `/api/v1/` structure** (versionamento)
2. **Adicionar smoke tests** (endpoints críticos)
3. **Documentar API** (OpenAPI/Swagger)
4. **Configurar variáveis de ambiente** no GitHub (não-secretas)

### Médio prazo (features)
1. **Multi-engine support** (3D, GPU, Unity, Unreal)
2. **Templates marketplace** (galeria pública)
3. **Versioning de gerações** (snapshots de builds)
4. **Admin dashboard** (observability)

---

## 📊 Métricas atuais

- **Migrations:** 12 ✅
- **API Endpoints:** 59 ✅
- **Test Coverage:** 0% ❌
- **Deploy Status:** Configuração pendente ⚠️
- **API Versioning:** Não implementado ❌

---

## 🔗 Links úteis

- **Repositório:** https://github.com/avilainc/flow182
- **Servidor:** ssh root@178.104.195.66
- **Domínio:** https://flow182.avilaops.com
- **Secrets Setup:** [deploy/SETUP_SECRETS.md](/deploy/SETUP_SECRETS.md)
- **Deploy Workflow:** [.github/workflows/deploy.yml](/.github/workflows/deploy.yml)
