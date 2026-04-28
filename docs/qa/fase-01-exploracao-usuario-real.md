# Fase 01 — Exploração usuário real

> Sessão: 2026-04-28. Conta: `qa-flow182-2026@local.test` · 50 créditos iniciais.
> Fluxo executado: **Landing → CTA Build vazio → Signup → Dashboard → Onboarding (legacy + modular) → Builder (`/app?project=37`)**.

## Fricções

| # | Onde | Pensei demais porque… | Severidade |
|---|------|------------------------|-----------|
| F1 | `/` Hero | Cliquei em **Build** sem digitar nada. Sem mensagem de erro, sem aria-disabled, sem foco no input — o app simplesmente me jogou em `/signup` e o prompt (vazio) sumiu. Se eu **tivesse** digitado, o prompt também não é preservado pelo signup → frustração após criar conta. | Alta |
| F2 | `/dashboard` (estado vazio) | Quatro entry points para "criar app" competem visualmente sem hierarquia: **Assistente guiado** · **Importar** · **+ Novo app** (header) e **Criar agora** (card central). Não sei qual abre o quê. | Alta |
| F3 | `/onboarding` passos 3/4/5 | Barra de progresso mostra "Passo X de 7" mas **não distingue obrigatório de opcional**. Pulei pergunta multi (features) sem perceber que era pulável; só descobri quando "Próximo" continuou ativo. | Média |
| F4 | `/onboarding` passo 1 | Selecionei **App com IA** esperando algo diferente. O classificador (`pipeline.ts:42`) trata `ai_app` como alias de `saas` — promessa visual quebrada. | Alta |
| F5 | `/onboarding` último passo | **Modo modular (beta)** aparece num checkbox discreto abaixo do preview. É a feature mais robusta (sem LLM, < 1s) mas fica escondida. | Alta |
| F6 | `/onboarding` passo 1 | Botão **Voltar** fica `[disabled]` ocupando espaço — deveria ser `aria-hidden` ou ocultado. | Baixa |
| F7 | `/onboarding` → "Gerar app" com modular ✓ | Recebi 500. UI mostra apenas "Não foi possível montar o projeto modular agora." Sem retry, sem fallback automático para legacy, sem opção de copiar/abrir suporte. **Perdi os 6 passos respondidos** (estado preservado, mas sem consciência). | Crítica |
| F8 | `/app?project=37` (Builder) chat | Primeira "user message" exibida **é o prompt de sistema completo** (`Template selecionado: SaaS padrão... Construa um SaaS chamado...`). Nunca digitei isso, mas aparece como minha fala. Confunde. | Alta |
| F9 | Builder lateral direita | Ações **Anexar (Pro)**, **Tema (Pro)**, **Integrações (Pro)** aparecem `disabled` antes mesmo de eu tentar. Vê o paywall antes do valor — fricção comercial. | Média |
| F10 | Builder geração SaaS | Após gerar, **preview, código e exportar ficam disabled em silêncio**. O reply truncou no meio (maxTokens=4000 insuficiente para o template SaaS+CRUD+billing) → `extractHtml` regex `/```html\n([\s\S]*?)```/` não encontra fechamento → `html=''`. Crédito **foi debitado mesmo assim** (`orchestrator/index.ts:312`). | Crítica |
| F11 | Header do Builder | Modelo exibido: **"Gemma 4 · 31b-cloud (local) ⭐"** mas o `OLLAMA_MODEL` default no código é `gemma3:4b`. Não bate com o que o usuário espera ler depois de instalar local. | Média |
| F12 | `/` Pricing | Planos em **USD ($0/$29/$99)**. `BillingClient.tsx` exibe **BRL (R$ 0/29/99)**. Stripe checkout usa BRL. Inconsistência grave para conversão. | Crítica |
| F13 | `/` Hero | "32 builders · 36 apps criados" — números reais (lidos via `LandingClient.tsx:147`). Mas hasTraction>=25 é gating arbitrário; sem isso a barra some. Mostra dados pessoais agregados sem opt-out. | Baixa |
| F14 | `/onboarding` checkbox modular | Persiste preferência via `localStorage('flow182:onboarding:modular')` mas **não há indicador visual no header de qual modo o app foi gerado**. Após sucesso, vou pra `/app?project=…` (legacy) ou `/app/[id]/files` (modular) — duas URLs, dois layouts, sem migração. | Alta |
| F15 | `/dashboard` botão "Importar" | Sem hint do que importa. É bundle JSON do `bulk-export`. Usuário não sabe disso até tentar. | Média |

## Inconsistências

- **Onboarding diz "Passo 1 de 7"** mas o questionário tem só 6 perguntas + 1 nome. O cálculo `((step + 1) / total) * 100` em `OnboardingClient.tsx:175` está correto, mas o "7" inclui o nome — semanticamente o usuário acha que pulou um.
- **Project type → Template**: `landing → landing`, `saas → saas`, `internal → internal`, `ai_app → saas` (sem template próprio). Quem escolhe "App com IA" recebe SaaS genérico.
- **Modos do builder**: legacy (`/app?project=N`) preserva HTML único + chat; modular (`/app/[id]/files`) entrega árvore TS — **dois produtos no mesmo nome**.
- **Campo "Voltar"** no signup volta para `/`, não para a tela com o prompt digitado.
- **Pricing free na landing**: 50 mensagens/3 projetos. Em `BillingClient`: 50 créditos/sem limite de projeto. Em `core/billing/plans.ts`: PLAN_CREDITS["free"]=50. Os "3 projetos" da landing não aparecem em lugar nenhum do código.

## Não-óbvios

- Rate-limit silencioso: `/api/onboarding` 10/60s. Se o usuário clicar muito rápido, recebe 429 sem placeholder visual no botão.
- Cookie GitHub OAuth state (`flow182_gh_oauth_state`) sobrevive 10min. Se usuário abandonar e voltar 11min depois, "bad_state" silencioso na URL.
- `/api/auth/signin` retorna 200 + Set-Cookie, e a UI faz `router.push('/dashboard')` antes do cookie firmar — depende do navegador respeitar. Vi 2 `requestFailed: ERR_ABORTED` no log do dashboard pós-login.
- `extractHtml` espera ` ```html ... ``` `. Se o LLM responder sem o fence ou truncar, falha silenciosa.
- Avatar upload em data-URL (200KB max) — sem feedback se arquivo grande, sem thumbnail otimizado.

## Sugestões UX / V2

| Item | Sugestão | Esforço |
|------|----------|---------|
| Build vazio | Validar input antes de redirecionar; preservar prompt em URL `/signup?next=/app&prompt=…` | Baixo |
| 4 entry points no dashboard | Reduzir para 2: **Conversar com IA** (chat livre) e **Wizard guiado** (onboarding) | Baixo |
| Onboarding | Mostrar tag **(opcional)** em passos não-obrigatórios + skip explícito | Baixo |
| `ai_app` | Criar template real com integração de IA (chamada LLM exemplo, settings de provider) | Médio |
| Modular default | Mostrar modular como opção principal; legacy como "modo conversacional" alternativo | Médio |
| Modular crash | Catch detalhado + fallback automático para legacy + telemetria | Médio |
| Chat history | Renderizar **só o que o usuário digitou**, não o prompt construído. System prompt fica oculto, com botão "ver prompt completo" para debug. | Baixo |
| Truncamento | Detectar `html===''` após extract → mostrar banner "App incompleto, refazer?" + **estornar crédito** | Médio |
| Botões Pro disabled | Esconder ou trocar para "Desbloqueie no Pro →" linkando pricing | Baixo |
| Currency | Detectar locale + chamar Stripe com BRL/USD adequado; landing dinâmica | Médio |
| URLs unificadas | Migrar tudo para `/app/[slug]` com query `?view=preview|files|chat` | Alto |
| Stats hero | Sempre exibir + opt-out por usuário em settings | Baixo |
