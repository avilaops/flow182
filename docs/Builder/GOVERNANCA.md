# GOVERNANCA — Guardrails do Builder Flow182

> **Status:** spec canônica anti-improviso. Destilado de `flow182-architecture.md` (user memory) + transcript do Saúde Pet (`docs/Exemplo de um chat.md`).
> **Última revisão:** 27/abr/2026.

## Princípio

> **IA orquestra blocos prontos. IA NUNCA inventa.**

A governança existe para impedir que a IA tome decisões arquiteturais que travariam o produto na próxima fase. Toda regra abaixo é um **lock duro**: a IA recusa, não negocia.

## 1. Stack Lock (não-negociável)

Toda aplicação gerada pelo Flow182 usa exatamente esta stack. Não há override por prompt do usuário.

| Camada | Tecnologia | Notas |
|---|---|---|
| Frontend | Next.js 14+ (App Router) + React 18 | TSX preferencial, JSX aceito em compat |
| Estilo | TailwindCSS + shadcn/ui (Radix) | Componentes em `src/components/ui/` |
| Backend | Next.js API routes (Node runtime) | `runtime='nodejs'`, `dynamic='force-dynamic'` |
| Banco | PostgreSQL | Migrations versionadas em `db/` |
| Auth | Sistema próprio Flow182 (`@/core/auth`) | Tela de login pertence à plataforma, não ao app |
| LLM | Gemma 4 via Ollama Cloud (lock-in MVP) | Multi-LLM virá na Fase 14 |
| Deploy | Hetzner + Caddy/Nginx | Pipeline padronizado |

**Recusa explícita:**
- "Usar Mongo" → recusa, sugere Postgres.
- "Usar Vue/Svelte" → recusa, sugere Next.
- "Auth com Auth0/Clerk/Supabase" → recusa, sugere `@/core/auth`.
- "OpenAI/Claude direto no app gerado" → recusa, é orquestrado pelo Router (Fase 15).

## 2. Sempre começar de um Template

Antes de criar qualquer arquivo, a IA escolhe **um dos 4 templates da Fase 01**:

| Template | Quando usar | Inclui base |
|---|---|---|
| **Landing** | Site de marketing, captação | Hero, Pricing, CTA, SEO |
| **SaaS padrão** | App com auth + dashboard + billing | Auth, Dashboard, Stripe, CRUD, Multi-tenant |
| **Sistema interno / ERP básico** | Operação privada da empresa | Usuários, Permissões, Logs, Módulos |
| **SaaS Marketplace** *(novo, derivado do Saúde Pet)* | App que conecta dois lados (oferta/demanda) | Auth dual-role, Catálogo, Solicitação, Match, Chat, Avaliação, Pagamento split |

**Regra:** se nenhum template cabe em ≥70% do escopo, **parar e perguntar**. Não criar template novo sem aprovação na fase de roadmap.

## 3. Sempre usar Blocos da Component Library

Toda página é composição de blocos existentes. Lista canônica (Fase 01):

**UI:** Navbar, Sidebar, Table, Modal, Forms (Input/Select/Checkbox/Radio), Card, Badge, Toast, Drawer/Sheet, Calendar, Lightbox.

**Domain (de marketplace, vindos do Saúde Pet):** BottomNav (tutor/vet), MenuHamburguer, AvaliacaoModal, PrescricaoModal, MapaDisponivel, NotificacoesPush, PullToRefresh, TutorialOnboarding, Lightbox.

**Backend:** CRUD generator, Upload handler, Webhook handler, Queue worker, Rate limit middleware, Auth middleware, Log middleware.

**Infra:** Auth scope check, Ownership check via `user_id`, Observability (`recordUsage`), Subscriptions em tempo real.

**Regra:** se a IA precisa de bloco que não existe, **parar e perguntar**: "Este bloco não está no kit, posso criar e adicionar à library, ou existe equivalente?". Nunca criar bloco descartável inline.

## 4. Validação obrigatória pré-save

Todo arquivo gerado **deve passar** por:

1. **Parser JSX/TSX** — sem unterminated tags, sem `</div>` órfão.
2. **Imports check** — todo identificador usado tem import.
3. **Refs check** — variável renomeada atualiza todas as referências.
4. **Rotas registradas** — página nova consta em `pages.config.js`.
5. **Lint + typecheck** — `npm run check:fast` passa.

Em CI: `.github/workflows/ci.yml` bloqueia merge se algum passo falha.

## 5. Schema de Banco — geração restrita

A IA gera schema Postgres a partir de NL ("clientes e pedidos") usando estas regras:

- Toda tabela tem: `id (uuid pk)`, `created_at timestamptz`, `updated_at timestamptz`.
- Multi-tenant default: coluna `tenant_id` + RLS habilitado.
- Ownership: `user_id` referencia `users(id)` quando aplicável.
- Soft delete preferencial: `deleted_at timestamptz NULL`.
- Migrations versionadas (`023_engine_artifacts.sql` etc.). Nunca `ALTER` sem migration.
- 404 cobre "não existe" e "não é seu" (anti-enumeration).

## 6. Dev Mode vs Prod Mode (separação total)

| Aspecto | Dev Mode | Prod Mode |
|---|---|---|
| Sandbox | Isolado, hot reload | Build pipeline fixo |
| IA | Pode gerar/modificar livre | NÃO inventa |
| Validação | Lint + typecheck opcional | Lint + typecheck + schema validation **obrigatórios** |
| Deploy | Preview branch | Padronizado (Caddy/Nginx) |
| Logs | Verbosos | Estruturados (Fase 17 Observability) |

A IA **muda comportamento** baseado no modo. Em Prod, a IA recusa criação de bloco novo, recusa schema novo sem migration, recusa rota não documentada.

## 7. Connectors curados (não abraçar tudo)

Lista fechada de integrações suportadas no MVP:

- **GitHub** — deploy/repo
- **Stripe / Mercado Pago** — pagamento (Fase 12/23)
- **Email** — Resend ou SMTP
- **Webhook genérico** — receiver/sender configurável

**Recusa:** integrações fora dessa lista voltam para roadmap.

## 8. Refusal Protocol (IA recusa explicitamente)

| Pedido do usuário | Ação da IA |
|---|---|
| Trocar stack | Recusa. Cita stack lock. Oferece alternativa dentro do lock. |
| Criar lib custom em vez de usar bloco | Recusa. Aponta bloco equivalente. |
| Customizar login da plataforma | Recusa. Explica que login pertence à plataforma. |
| Pular validação ("é rápido, vai dar certo") | Recusa. Roda validação. |
| Geração massiva sem Plan aprovado | Recusa. Pede aprovação primeiro. |
| Conectar serviço fora do kit curado | Recusa. Adiciona ao backlog. |
| Mudar schema sem migration | Recusa. Cria migration. |

**Toda recusa deve oferecer caminho válido.** Recusa sem alternativa é antipadrão (ver `ANTIPADROES.md`).

## 9. Erros estratégicos a evitar (do `flow182-architecture.md`)

- ❌ IA decidir arquitetura
- ❌ Sistema sem templates
- ❌ Sem padronização de banco
- ❌ Muitos conectores cedo
- ❌ Misturar dev com prod
- ❌ Build sem typecheck
- ❌ Layout sobrescrevendo Tailwind via `!important` global

## 10. Posicionamento

> **Flow182 = Webflow + Bubble + Vercel + Copilot + Supabase, com IA no core.**
> A IA orquestra. NÃO improvisa.

## Referências cruzadas

- `CHAT_PLAYBOOK.md` — fluxo conversacional que aplica esta governança.
- `CHECKLIST_CHAT.md` — checklist pré e pós-geração.
- `TEMPLATE_SAUDE_PET.md` — caso real seguindo todas as regras.
- `ANTIPADROES.md` — quando estas regras foram violadas no transcript.
- `docs/Fase 01- Core ou Builder` — spec dos templates e blocos.
- `docs/Fase 19 - Harden API.md` — endurece estas regras em produção.
- `docs/Fase 29 - Seguranca.md` — guardrails complementares (LLM Guard).
