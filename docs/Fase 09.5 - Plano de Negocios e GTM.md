# Fase 09.5 — Plano de Negócios & Go‑to‑Market

> Última revisão: 27/04/2026
> Status: planos vivos em `src/modules/marketing.ts` (PLANS) + checkout Stripe em `src/modules/billing/*`

---

## 1. Posicionamento

**Flow 182** é a forma mais rápida de transformar uma ideia em app rodando, em **português**. Concorrentes globais (Lovable, Bolt, v0, Replit Agent) cobram em USD, têm UX em inglês e cobram caro por crédito. **Nós somos a alternativa BR-first**: preço em BRL, suporte em PT, integrações nativas com o stack que o builder brasileiro já usa (Stripe BR, Supabase, GitHub, Resend).

**Tagline:** *"Construa sem limites. Comece grátis."*

**Pilares de produto:**
1. IA que entende você (PT‑BR nativo, contexto multimodal)
2. Preview instantâneo (sem build, sem espera)
3. Anexe qualquer coisa (imagens, PDF, Figma)
4. Integrações nativas (Stripe, Supabase, GitHub, Resend)
5. Deploy em `flow182.dev` em um clique

---

## 2. ICP (Ideal Customer Profile)

| Persona | Descrição | Plano alvo | Job-to-be-done |
|---|---|---|---|
| **Indie Hacker BR** | Solo founder, 22–35a, valida 2–3 ideias/mês | Pro (R$29) | "Quero um MVP rodando hoje à noite, sem backend caro" |
| **Freelancer / Agency** | Devs front‑end ou no‑code, atendem PMEs | Pro→Business | "Quero entregar 3 sites/landing pages por semana" |
| **PME / Squad** | Time de 3–10 pessoas em produto/ops | Business (R$99) | "Queremos automatizar fluxos internos sem contratar dev" |
| **Estudante / Hobbyist** | 18–24a, descobrindo programação | Free | "Quero aprender e brincar" |

**Geo:** Brasil (90%), LATAM PT (5%), expat BR (5%).

---

## 3. Planos & Pricing

Fonte canônica: [src/modules/marketing.ts](src/modules/marketing.ts#L1)

| Plano | Preço | Créditos/mês | CTA | Identidade comercial |
|---|---|---|---|---|
| **Free** | R$ 0 | 50 | "Começar grátis" | Aquisição / onboarding |
| **Pro** *(popular)* | R$ 29 | 1.000 | "Assinar Pro" | Conversão principal |
| **Business** | R$ 99 | 5.000 | "Falar com vendas" | Expansão / times |

**Stripe:**
- Produtos: `Flow 182 Pro` e `Flow 182 Business` (criados via [scripts/stripe-create-products.mjs](scripts/stripe-create-products.mjs))
- Moeda: BRL · cobrança mensal recorrente
- **Trial: 7 dias com cartão** (reduz fricção, captura intent forte)
- Locale Stripe Checkout: `pt-BR` · `allow_promotion_codes: true`
- `lookup_key` estável: `flow182_pro_monthly_brl`, `flow182_business_monthly_brl`

**Política de créditos:** 1 crédito ≈ 1 mensagem IA. Reset mensal no aniversário do plano. Sem rollover (manter modelo simples).

---

## 4. Funil & Conversão

```
Anônimo → /pricing → /signup?plan=pro&checkout=1 → /api/billing/checkout (Stripe) → /billing/success → /dashboard
```

**Fluxo de 1‑clique** ([src/app/pricing/page.tsx](src/app/pricing/page.tsx) → [src/app/signup/page.tsx](src/app/signup/page.tsx)):
- Anônimo clica "Assinar Pro" em `/pricing` → vai para `/signup?plan=pro&checkout=1`
- Banner mostra plano selecionado durante signup
- Após criar conta, redireciona automaticamente para `/api/billing/checkout?plan=pro`
- Stripe Checkout BRL pt-BR com trial 7d
- Webhook `checkout.session.completed` ativa o plano e atualiza `users.plan_status`

**Métricas-alvo do funil (T+90 dias):**
| Métrica | Meta inicial | Stretch |
|---|---|---|
| Visitor → Signup | 8% | 12% |
| Signup → Trial | 25% | 40% |
| Trial → Paid | 35% | 50% |
| Paid → Retain M3 | 70% | 85% |
| **CAC payback** | < 3 meses | < 1 mês |

---

## 5. Unit Economics (modelo)

Custos diretos por usuário Pro/mês (estimativa):
- LLM (1.000 msgs × ~3¢) ≈ R$ 30 — **maior alavanca de margem**
- Infra compartilhada (compute + storage) ≈ R$ 4
- Stripe fee (3,99% + R$0,39) ≈ R$ 1,55 sobre R$29
- **COGS Pro ≈ R$ 35,55** ⚠️ — *atualmente operando no zero/negativo no Pro*

**Mitigação obrigatória nas 4 primeiras semanas após launch:**
1. Cache agressivo de prompts repetidos (target: −30% custo LLM)
2. Roteamento por modelo (Haiku/4o-mini para tarefas simples, Sonnet/4 só quando necessário)
3. Soft-cap em 1.000 msgs (hard-cap em 1.500 com aviso no app)
4. Renegociar volume com provedor LLM ao bater 500 MAU pagos

**Margem-alvo após otimização:** Pro > 50% · Business > 70%.

---

## 6. Go‑to‑Market (T+90 dias)

### Fase 1 — Soft launch (semanas 1–2)
- Beta privado: 50 indie hackers BR via Twitter/X DM (lista pessoal)
- Coleta de NPS, bugs, top‑3 features pedidas
- Iteração rápida (deploy diário via GitHub Actions)

### Fase 2 — Public launch (semanas 3–6)
- **Conteúdo:** thread no X "Construí em PT um clone do Lovable" + vídeo demo 90s
- **Comunidades:** Hacker News BR, /r/brdev, Indiehackers BR (Telegram), Codecon
- **Product Hunt** internacional (semana 4) com posicionamento "Lovable for Portuguese builders"
- **SEO programático:** 50 landing pages "Como criar [tipo de app] com IA" (templates + screenshots)

### Fase 3 — Growth loops (semanas 7–12)
- **Loop 1 — Compartilhamento:** todo app deployado em `flow182.dev/[user]/[app]` tem badge "Made with Flow 182" (clicável → `/?ref=app`)
- **Loop 2 — Templates:** marketplace de templates da comunidade (creator ganha 30% de qualquer Pro convertido)
- **Loop 3 — Affiliate:** 30% recorrente por 12 meses para criadores de conteúdo
- **Loop 4 — Free → Pro:** trigger em 80% dos créditos consumidos (modal in-app + email)

### Canais & CAC alvo
| Canal | CAC | Volume esperado/mês |
|---|---|---|
| Orgânico (X, comunidades) | R$ 0 | 80–150 trials |
| SEO programático | R$ 5 | 30–60 trials |
| Afiliados | R$ 12 | 50–100 trials |
| Ads (Meta/Google) — só após métrica validada | R$ 25 | 200+ trials |

---

## 7. Métricas Norte (North Star)

**NSM:** *Apps deployados por usuário ativo / semana* (proxy direto de valor entregue, prediz retenção e willingness‑to‑pay).

**Dashboard de board (atualizar semanalmente):**
- MRR (R$) e crescimento WoW
- Pago ativos (Pro + Business)
- Trial → Paid conversion
- Churn mensal (logo + receita)
- COGS por usuário pago
- NSM (apps/user/week)

---

## 8. Roadmap de Monetização

| Trimestre | Iniciativa | Impacto esperado |
|---|---|---|
| Q2/2026 | Trial 7d com cartão (live) | +30% trial→paid |
| Q2/2026 | Plano anual com 20% off | +15% LTV |
| Q3/2026 | Add‑on de créditos (avulso) | +10% ARPU |
| Q3/2026 | Plano Team (5 seats) entre Pro e Business | nova faixa R$ 49/seat |
| Q4/2026 | API pública (pay‑per‑call) | nova receita B2B |
| Q4/2026 | White‑label para agências | enterprise tier |

---

## 9. Riscos & Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| COGS LLM > preço Pro | Alta | Crítico | Cache + roteamento + caps (seção 5) |
| Concorrente global lança em PT‑BR | Média | Alto | Velocidade de execução + integração Stripe BR + comunidade |
| Stripe BR limitar BRL a contas verificadas | Baixa | Médio | Manter conta US como fallback (USD pricing) |
| Abuse / fraud (cartões clonados) | Média | Médio | Trial com cartão + Stripe Radar + rate-limit por IP |
| Hetzner outage | Baixa | Alto | Backup snapshot diário + runbook de migração para Vercel |

---

## 10. Próximas decisões (aguardando input)

1. **Stripe TEST keys** — necessário antes de rodar `scripts/stripe-create-products.mjs` (atualmente só temos `sk_live_`)
2. **Webhook secret prod** — criar endpoint em https://flow182.avilaops.com/api/billing/webhook no dashboard Stripe e capturar `whsec_*`
3. **Trial 7d sem cartão vs. com cartão** — atualmente configurado COM cartão (maior conversão paid, menor volume trial). Confirmar.
4. **Ofertas de launch** — primeira semana com cupom `LAUNCH50` (50% off 3 meses)?
