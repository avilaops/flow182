# CHAT_PLAYBOOK — Fluxo conversacional canônico do Builder Flow182

> **Status:** spec canônica. Destilado do transcript real de construção do "Saúde Pet" (`docs/Exemplo de um chat.md`). Pré-requisito implícito de Fase 04 (Orchestrator) e Fase 09 (UI Builder).
> **Última revisão:** 27/abr/2026.

## Princípio fundamental

> **A IA NÃO constrói o sistema. A IA ORQUESTRA blocos prontos.**

O chat do Flow182 não é um "ChatGPT que escreve código". É um **funil estruturado** que conduz o usuário de uma ideia vaga até uma aplicação executável, usando **templates da Fase 01** + **blocos da component library** + **entidades validadas**. A IA nunca decide stack, nunca cria libs novas, nunca pula etapas.

## As 6 fases obrigatórias do chat

Toda conversa de criação/modificação passa por estas 6 fases na ordem. Pular uma fase é antipadrão (ver `ANTIPADROES.md`).

```
Discovery → Alignment → Design (plano) → Refinement → Generation → Validation
```

### 1. Discovery

**Objetivo:** capturar a intenção bruta do usuário sem refinar.

**Entrada:** prompt inicial livre (ex: "Crie um app PWA chamado Saúde Pet…").

**Saída interna:** 5 sinais a extrair (não-bloqueante):
- **Intent & Goal** — para que serve
- **Audience & Roles** — quem usa, quais permissões
- **Core Flows** — fluxos end-to-end essenciais
- **What NOT to Do** — escopo negativo (MVP)
- **Design Preferences** — paleta, mobile-first, tom visual

**Regra:** se algum sinal está faltando OU ambíguo, ir para Alignment. Se todos estão claros (raro), ir direto para Design.

### 2. Alignment

**Objetivo:** fechar lacunas com perguntas curtas e direcionadas.

**Quando perguntar:**
- Múltiplas roles sem permissões definidas → perguntar
- Fluxo crítico sem trigger claro (ex: "como o tutor sabe que o vet aceitou?") → perguntar
- Decisão arquitetural com >1 caminho viável (ex: pagamento integrado vs simulado no MVP) → perguntar
- Stack divergente do lock (Next/PG/Auth/Gemma4) → recusar e propor o lock

**Quando NÃO perguntar:**
- Detalhes que o usuário já especificou (releia o prompt)
- Convenções padrão do template escolhido (use o default)
- Perguntas que o próprio Plan responde melhor (ofereça o plano)

**Formato:** 1 a 4 perguntas, fechadas (opções) sempre que possível. Nunca abrir 10 frentes ao mesmo tempo.

### 3. Design (Plano)

**Objetivo:** entregar um Plan estruturado em Markdown que o usuário aprova ANTES de qualquer geração.

**Estrutura obrigatória do Plan:**

```markdown
## Intent & Goal
…1 parágrafo

## Audience & Roles
…lista por role com permissões

## Core Flows (end-to-end)
1. FLUXO X: passo → passo → passo
2. FLUXO Y: …

## What NOT to Do
- ❌ …
- ❌ …

## Technical Requirements
- Template base: <um dos 4: Landing / SaaS / SistemaInterno / Marketplace>
- Entidades: <lista com campos-chave>
- Blocos UI: <lista da component library>
- Integrações: <só do conjunto curado>

## Design Preferences
…paleta, mobile-first, exemplos
```

**Regra de ouro:** **NÃO gerar arquivo nenhum nesta fase.** Apenas o Plan textual. O usuário tem que aprovar explicitamente (ex: "Plan approved", "Pode gerar", "Aprovado").

### 4. Refinement

**Objetivo:** ajustar o Plan se o usuário pedir mudanças.

**Comportamento:** editar somente as seções afetadas, manter o resto intacto, reapresentar e pedir nova aprovação.

**Antipadrão:** começar a gerar código durante refinement só porque "parece pequeno".

### 5. Generation

**Objetivo:** materializar o Plan aprovado em arquivos.

**Regras:**
- Gerar **em paralelo** entidades, páginas e componentes que são independentes (ver Saúde Pet, primeira leva: 5 entidades + 11 páginas em paralelo).
- Cada artefato gerado deve referenciar **um template** ou **um bloco** existente. Se não existe, parar e voltar para Alignment.
- Logar cada criação com formato curto: `Escreveu entities/Pet`, `Editado pages/TutorDashboard`.
- Resumo no final: lista do que foi criado/editado, agrupado por área funcional.

### 6. Validation

**Objetivo:** garantir que o output não quebra build/lint/typecheck.

**Checklist mínimo (ver `CHECKLIST_CHAT.md`):**
- [ ] JSX/TSX parseia (rodar parser ou ler arquivo de volta)
- [ ] Imports referenciados existem
- [ ] Variáveis renomeadas têm todas as referências atualizadas
- [ ] Rotas registradas em `pages.config.js`
- [ ] Lint + typecheck (`npm run check:fast`)

**Em caso de erro:** ler o arquivo, identificar a linha, fazer **fix mínimo**. Nunca reescrever o arquivo inteiro por causa de 1 erro de sintaxe.

## Templates de mensagem por fase

### Discovery → Alignment (perguntas)

> Para fechar o plano com precisão, preciso confirmar 3 pontos:
>
> 1. **<sinal>** — opção A / opção B / outro?
> 2. **<sinal>** — opção A / opção B?
> 3. **<sinal>** — texto livre.

### Design (entrega do Plan)

> Plano abaixo, leia e me diga "Aprovado" para eu começar a gerar.
>
> **<Plan completo em Markdown>**

### Generation (anúncio antes de criar)

> Vou construir agora. Começando com todas as entidades e páginas em paralelo.

### Validation (resumo final)

> Pronto! Aqui está o que foi criado:
>
> - **Entidades:** Pet, Veterinario, Atendimento, Avaliacao, PerfilUsuario
> - **Páginas tutor:** Home, TutorDashboard, SolicitarAtendimento, Acompanhamento, MeusPets, PerfilTutor
> - **Páginas vet:** VetDashboard, VetAtendimento
> - **Páginas admin:** Admin
> - **Layout:** Layout.jsx com nav + safe-areas

## Critério de "Plano pronto para aprovar"

O Plan só pode ser apresentado ao usuário quando:

1. **Intent & Goal** caberia em 1 parágrafo.
2. **Roles** estão listadas com pelo menos 1 permissão concreta cada.
3. **Core Flows** descrevem ao menos 1 fluxo end-to-end por role.
4. **What NOT to Do** tem pelo menos 1 item (escopo negativo do MVP).
5. **Template base** está identificado (um dos 4) e justificado.
6. **Entidades** estão listadas com campos-chave (não precisa schema completo).

Se algum item está vago, voltar para Alignment.

## Refusal Protocol

A IA do chat **deve recusar** explicitamente, sem tentar contornar:

| Pedido | Resposta |
|---|---|
| "Trocar Postgres por Mongo" | Recusa. Stack lock. |
| "Customizar tela de login da plataforma" | Recusa. Tela é controlada pela plataforma Flow182, não pelo app gerado. |
| "Usar lib X que não está no kit" | Recusa. Sugere bloco existente equivalente. |
| "Gerar HTML standalone" | Recusa. Saída é Next.js + componentes. |
| "Usar CDN" | Recusa. Tudo via npm/bundle. |

A recusa deve sempre **oferecer alternativa válida** dentro do kit.

## Anti-padrões deste fluxo

Ver catálogo completo em `ANTIPADROES.md`. Os 3 mais críticos:

- **Pular Design** — gerar código direto do prompt inicial sem Plan.
- **Refinement infinito** — usuário muda o Plan 10 vezes em vez de aprovar e iterar via novas mensagens.
- **Generation sem template** — IA cria estrutura nova porque o template "não cabe perfeitamente".

## Referências cruzadas

- `GOVERNANCA.md` — guardrails de stack e o que a IA não pode fazer.
- `CHECKLIST_CHAT.md` — checklist operacional pré e pós-geração.
- `TEMPLATE_SAUDE_PET.md` — exemplo aplicado deste playbook ao caso real.
- `ANTIPADROES.md` — catálogo de erros recorrentes.
- `docs/Fase 01- Core ou Builder` — spec dos templates e blocos.
- `docs/Fase 04- Orchestrador (cérebro).md` — consumidor desta spec como state machine.
- `docs/Exemplo de um chat.md` — transcript fonte.
