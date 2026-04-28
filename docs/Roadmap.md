# Roadmap Flow 182

> Status: 27/abr/2026. Fases 02–10 concluídas e em produção.
> Documentos detalhados em `docs/Fase XX - *.md`.
> Spec canônica do chat/builder (gold standard derivado do caso Saúde Pet): `docs/Builder/` — pré-requisito implícito de Fases 02 (RAG), 04 (Orchestrator), 09 (UI Builder) e 29 (Segurança).
> Spec canônica do **AI Operating Layer** (Gateway → Router → Context Builder → Registry → Provider): `docs/AI/` — referência transversal para Fases 02, 03, 11, 14, 15, 16, 17, 29, 30. Toda mudança em IA passa por essas regras.

## Leitura base do sistema hoje

**Forte (já pronto)**
Auth + OAuth · Projects CRUD + deploy · Builder + Orchestrator · MCP funcional · Dashboard/admin · Billing básico · Integrações (GitHub, Hetzner)

**Médio**
RAG (faltando embeddings reais) · Analytics (sem retention/cohort) · Tests (5 arquivos) · Platform (contrato sem backends)

**Fraco / stub**
Engines (só web funciona) · `embeddings.ts` · Platform HTTP real · Custo/token/billing real por IA

## Filosofia

Saí da fase de **construir sistema**. Estou na fase de **transformar sistema em produto que escala e gera dinheiro**. Por isso a ordem priorizada não é técnica, é de impacto comercial:

> dinheiro real (12, 13, 23) > IA core (11, 14, 15, 16) > qualidade (17, 18, 19) > crescimento (20, 24, 26, 27) > infra/maturidade (21, 22, 28, 29, 30)

Se eu fizer engines, marketplace ou multi-tenant ANTES de billing real, tokens medidos e router de IA, **eu trava o negócio**.

## As 20 próximas fases

| # | Nome | Bloco | Impacto | Status |
|---|---|---|---|---|
| 11 | Embeddings reais | IA core | 🔥 alto | TODO |
| 12 | AI usage real (tokens + custo) | Dinheiro | 🔥 alto | TODO |
| 13 | Credit system | Dinheiro | 🔥 alto | TODO |
| 14 | Multi-LLM (Groq, GPT, Gemini, Ollama) | IA core | 🔥 alto | TODO |
| 15 | Router de IA (custo + latência) | IA core | 🔥 alto | TODO |
| 16 | Cache inteligente de IA | IA core | médio | TODO |
| 17 | Observability (trace + spans) | Qualidade | 🔥 alto | TODO |
| 18 | Testes de verdade | Qualidade | médio | TODO |
| 19 | Harden API (produção real) | Qualidade | médio | TODO |
| 20 | Share / Explore viral (growth) | Produto | 🔥 alto | TODO |
| 21 | Refatorar engines (decisão) | Infra | médio | TODO |
| 22 | Deploy real robusto | Infra | médio | TODO |
| 23 | Billing avançado (planos, limites, overage) | Dinheiro | 🔥 alto | TODO |
| 24 | Onboarding otimizado (conversão) | Produto | médio | TODO |
| 25 | Analytics de produto (retention, cohort, funil) | Produto | médio | TODO |
| 26 | Template marketplace | Produto | médio | TODO |
| 27 | Versionamento de projetos | Produto | médio | TODO |
| 28 | Performance geral | Infra | médio | TODO |
| 29 | Segurança (LLM Guard, LGPD, CSP) | Infra | 🔥 alto | TODO |
| 30 | Multi-tenant preparado | Infra | depende | TODO |

## Ordem prática recomendada

```
11 → 12 → 13 → 14 → 15 → 17 → 20
```

Depois disso, escolher entre `(16, 18, 19)` para fechar qualidade ou `(23, 24, 25)` para acelerar receita conforme demanda.

## Blocos temáticos

### 💰 Dinheiro
F12 (medir tokens/custo) → F13 (créditos) → F23 (planos avançados, overage).

Sem este bloco, IA core não fatura.

### 🧠 IA core
F11 (embeddings reais) → F14 (Multi-LLM) → F15 (Router) → F16 (Cache).

Sem este bloco, qualidade do builder não cresce e custo não cai.

### 🧪 Qualidade
F17 (observability) → F18 (testes) → F19 (harden).

Sem este bloco, fase 15+ vira pesadelo de produção.

### 🚀 Produto / Growth
F20 (share viral) → F24 (onboarding otimizado) → F25 (analytics) → F26 (marketplace) → F27 (versionamento).

Cada uma sobe um eixo: tráfego, conversão, decisão, oferta, retenção.

### 🏗 Infra / maturidade
F21 (engines) → F22 (deploy) → F28 (performance) → F29 (segurança) → F30 (multi-tenant).

São fases que destravam clientes específicos; não fazer cedo demais.

## Dependências críticas

- **F13 depende de F12** — não dá pra gastar créditos sem medir custo.
- **F15 depende de F14** — router precisa de mais de um backend.
- **F16 depende de F11 e F14** — cache L3 precisa de embeddings reais; cache L1 precisa de provedor unificado.
- **F23 depende de F12 + F13** — billing avançado só faz sentido em cima de uso medido + crédito.
- **F25 depende de F17** — analytics de produto reaproveita logs estruturados.
- **F26 depende de F20 + F23** — marketplace vive de descoberta + monetização.
- **F30 depende de F23 + F29** — multi-tenant exige plano team estável e segurança madura.

## Alerta

Tentação clássica é fazer engines (F21), marketplace (F26) e multi-tenant (F30) antes de billing/tokens/router. Resultado: produto bonito, sem receita previsível e com custo de IA estourado. Não cair nessa.

## Critério de saída de cada fase

1. Doc da fase implementado conforme requisitos.
2. tsc verde, testes passando.
3. CI verde, deploy em staging, smoke em produção.
4. Métrica de sucesso da fase medida em produção por pelo menos 3 dias.
5. Atualizar este roadmap mudando status para **DONE** + commit hash.
