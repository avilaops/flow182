# Camadas — Papel de cada uma sem ambiguidade

> Companheiro de [ARQUITETURA.md](ARQUITETURA.md). Define com precisão o que cada camada **faz** e **não faz**.

## 1. AI Gateway

**É:** única porta pública de IA no sistema. Tudo que é "IA" no AvilaOps passa aqui.

**Faz:**

- Recebe request da app (texto, modo, identidade do usuário)
- Repassa para Security Layer (autorização) e depois Router
- Devolve resposta ao app

**Não faz:**

- Não sabe qual modelo vai rodar
- Não sabe qual provider existe
- Não monta prompt, não busca RAG, não chama tool
- Não decide custo, não decide cache

**Regra:** se um app importa qualquer coisa de `src/core/ai/*` que não seja o Gateway, é bug.

## 2. AI Router (cérebro)

**É:** onde mora a inteligência da arquitetura.

**Faz:**

- Resolve provider para a request (hoje: ollama)
- Resolve modelo (gemma4:31b, llama3.3, mistral, etc.)
- Resolve modo (ask / edit / agent)
- Aplica política por app (Platform ≠ Flow182 ≠ Instagram)
- Fallback lógico quando provider primário falha (futuro)
- Política de custo/latência (Fase 15)

**Não faz:**

- Não conhece dados do usuário além de `{app, userId, mode}`
- Não monta contexto (delega ao Context Builder)
- Não chama provider direto (delega ao Registry)
- Não filtra por permissão (Security já fez antes)

**Regra:** toda decisão sobre "qual IA usar" mora aqui. Se outro lugar decide modelo, é bug.

## 3. Context Builder (camada nova, crítica)

**É:** o que monta a entrada real do modelo.

**Faz:**

- Busca RAG (vetorial, documentos, histórico) **respeitando o escopo**
- Lista MCP tools disponíveis para essa request **respeitando permissões**
- Compila prompt final (system + user + context + tools spec)
- Injeta memória contextual

**Não faz:**

- Não decide modelo
- Não autoriza nada (Security já filtrou)
- Não executa tool — apenas declara quais existem

**Regra:** este é o componente que separa "chamada de IA" de "agente de verdade". Detalhe em [CONTEXT_BUILDER.md](CONTEXT_BUILDER.md).

## 4. AI Registry

**É:** catálogo plugável de providers.

**Faz:**

- Mantém mapa `providerName → ProviderInstance`
- Permite registrar/desregistrar providers em runtime ou config
- Resolve provider pedido pelo Router

**Não faz:**

- Não decide qual provider usar (Router decide)
- Não conhece políticas de modelo
- Não mantém estado de request

**Regra:** adicionar Groq/OpenAI/qualquer provider é só registrar aqui. Zero impacto em apps, Router ou Context.

## 5. AI Provider (implementação)

**É:** adapter para um backend específico.

**Faz:**

- Recebe `{model, prompt, tools, params}` normalizado
- Traduz para chamada nativa do backend (Ollama HTTP, Groq SDK, OpenAI SDK)
- Retorna resposta normalizada
- Reporta latência, tokens, erros

**Não faz:**

- Não escolhe modelo
- Não sabe contexto de app
- Não busca RAG
- Não decide retry policy de alto nível

**Hoje ativo:** `OllamaProvider` (único). Demais são plugáveis no Registry.

**Regra:** Provider é um **driver**. Burro de propósito.

## 6. Infraestrutura

**É:** os servidores físicos/virtuais que rodam modelos.

**Faz:**

- Roda Ollama (porta 11434)
- Mantém modelos carregados (gemma4:31b, llama3.3, etc.)
- Garante uptime, GPU, rede, tunnel quando aplicável

**Não faz:**

- Não conhece o resto do sistema
- Não aplica política nenhuma — só executa o que chega

**Regra:** trocar/escalar infra (cluster, load balancer, multi-node) **não toca em nenhuma camada acima**.

## 7. Tabela de responsabilidade (RACI simplificado)

| Decisão | Gateway | Router | Context | Registry | Provider | Security |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Autenticar request | — | — | — | — | — | **R** |
| Escolher provider | — | **R** | — | — | — | — |
| Escolher modelo | — | **R** | — | — | — | — |
| Buscar RAG | — | — | **R** | — | — | — |
| Listar MCP tools | — | — | **R** | — | — | — |
| Filtrar tools por permissão | — | — | C | — | — | **R** |
| Compilar prompt | — | — | **R** | — | — | — |
| Resolver instance do provider | — | C | — | **R** | — | — |
| Chamar backend (HTTP) | — | — | — | — | **R** | — |
| Reportar tokens/custo | — | C | — | — | **R** | — |
| Audit log | C | C | C | — | C | **R** |

`R` = Responsible (faz), `C` = Consulted/Contribui, `—` = não envolvido.

## 8. Antipadrões de camada

- ❌ App importando Provider direto → fura Gateway
- ❌ Router buscando RAG → fura Context Builder
- ❌ Context Builder chamando Ollama → fura Registry/Provider
- ❌ Provider lendo `req.user` → fura Security
- ❌ Security decidindo modelo → fura Router

Detalhamento em [REGRAS.md](REGRAS.md).
