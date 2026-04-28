# Fase 07 — Visão V2 (produto + estratégia)

## Reflexão por fluxo

| Fluxo atual | Esse é o melhor possível? | Passos desnecessários | O sistema poderia antecipar? |
|---|---|---|---|
| **Landing → Build** | Não. Prompt vazio leva a signup vazio. | Validação ausente. | Pré-preencher signup com prompt; oferecer "guest preview" antes de exigir conta. |
| **Signup → Dashboard** | Médio. Dashboard mostra 4 CTAs sem ranking. | Estado vazio é genérico. | Após signup com `?prompt=…`, ir direto pro builder com geração já em curso. |
| **Onboarding 7 passos** | Não. 7 cliques + 1 input para gerar SaaS template — quem sabe o que quer perde tempo. | Passos 3, 4, 5 (features, scale, design) são opcionais e raramente mudam o output do classifier. | Detectar "intent forte" no data_domain ("loja de roupas com pagamento") e pular para geração. |
| **Builder iterar** | Médio. Chat funciona, mas mostra prompt do sistema. | "Anexar / Tema / Integrações" desabilitados gritam paywall. | Sugerir próximas iterações ("adicionar página de checkout?") com 1-clique. |
| **Modular pipeline** | Bom (quando funciona). Hoje quebra. | — | Devolver fallback automático. |
| **Deploy** | Não testado em runtime; UI mostra GitHub + Hetzner. | Hetzner provider deploy é stub (memória). | Botão "Publish" único decide provider pelo plano. |
| **Settings → integrações** | OK GitHub OAuth. | Stripe/Supabase/Resend prometidos na landing mas não implementados. | Esconder até que existam. |

## Oportunidades

### Automação
- **Auto-naming**: `deriveProjectName` já existe — promover para todo projeto, mostrar no header em tempo real.
- **Auto-deploy on save**: quando `html` é salvo válido, oferecer "publicar?" — hoje precisa abrir DeploymentsPanel.
- **Auto-rebuild on metadata change**: usuário editou blocos/template no painel "Modelo de dados" → trigger rebuild automático.
- **Auto-recovery**: build falhou? Retry 1× com mais tokens; se falhar → modo modular automático.
- **Auto-archive**: projetos sem update há 90d → mover para Arquivados.

### Simplificação extrema
- **Fluxo zero-clique**: home com input grande → Enter → signup inline (email-only com magic link) → build em paralelo.
- **Onboarding 2 perguntas**: "O que vc quer construir?" + "Para quê?" — resto é heurística.
- **Preview-first**: mostrar preview ANTES de chat. Chat aparece como overlay quando user pede mudança.
- **Domínio em 1 clique**: comprar `meunome.flow182.app` direto da UI.

### Features faltantes
- **Versionamento**: hoje cada `saveHtml` sobrescreve. UX espera "Cmd+Z" / histórico de versões. Já existe Fase 27 docs.
- **Colaboração**: 2 usuários no mesmo projeto = race condition. Multi-tab quebra.
- **Templates da comunidade**: prometido na landing free plan, não implementado.
- **Mobile preview**: iframe responsivo + alternar viewports (mobile/tablet/desktop).
- **AI debug**: "por que essa página tá branca?" — LLM olha html gerado e explica.

## Roadmap V2

### Now (1-2 semanas) — fix do que está quebrado
| Item | Impacto | Esforço |
|---|---|---|
| Estornar crédito quando `html===''` | Alto (refunds reais) | Baixo |
| Detectar truncamento + aumentar maxTokens | Alto (taxa de sucesso) | Baixo |
| Modular pipeline: log detalhado + UI mostra erro real + fallback automático | Alto | Médio |
| Esconder system prompt do chat history | Médio (confiança) | Baixo |
| Botões "(Pro)" disabled → CTA upgrade | Médio (conversão) | Baixo |
| Currency unificado (BRL ou auto-locale) | Alto (conversão) | Baixo |
| `/api/ai/stats` privado | Alto (segurança) | Baixo |
| Sem transação → wrap em `withTransaction` | Médio (corruption) | Baixo |
| ai_app: criar template real | Médio | Médio |

### Next (1-2 meses) — V2 product
| Item | Impacto | Esforço |
|---|---|---|
| Unificar `/app/[slug]` (legacy + modular) | Alto | Alto |
| Job system assíncrono + SSE | Alto | Alto |
| Versionamento (snapshots por geração) | Alto | Médio |
| Onboarding 2-pergunta + skip wizard | Alto | Médio |
| Provider chain único (deletar legacy AI path) | Alto | Médio |
| Auto-fallback LLM → modular | Alto | Médio |
| Schema validation Zod em routes | Médio | Médio |
| Storage abstraction (avatares, glb, etc.) | Médio | Médio |
| Templates community marketplace | Médio | Médio |
| Mobile/tablet preview viewports | Médio | Baixo |
| AI debug ("por que está branca?") | Alto | Médio |
| Domain comprar inline | Alto | Alto |

### Later (visão) — diferencial
| Item | Por quê |
|---|---|
| **SSO Avila único** (Flow182 + platform engines + painel) | Reduz fricção cross-app, abre cross-sell |
| **Engines como template no Flow182** (3d/gpu/unity) consumindo `platform/v1/engines/*` | Único builder de "qualquer tipo de app" |
| **Multi-LLM router** com cost+quality optimization | Reduz custo Ollama Cloud em 40-60% |
| **Eval suite contínua** com taxa de sucesso > 90% | Confiabilidade de SaaS sério |
| **Colab realtime (CRDT)** | Ampliar mercado para times pequenos |
| **Mobile builder** (PWA / Native) | Capturar criadores em movimento |
| **Comunidade pública (apps fork-ables)** | Loop viral, fonte de templates |
| **Embedded analytics no app gerado** | Diferencial vs Webflow/Bubble |

## Justificativa impacto/esforço

- **Now** = bugs que custam dinheiro (crédito, refund) ou matam conversão (currency). Fixes baixo esforço.
- **Next** = unificações que destravam manutenção e abrem features. Esforço médio mas paga em meses.
- **Later** = bets de diferenciação. Esforço alto, payoff longo.
