# AI Operating Layer — Arquitetura Final

> **Status:** martelo batido (27/abr/2026). Esta é a referência canônica de IA do AvilaOps/Flow182.
> Qualquer mudança em `src/core/ai/*`, `src/engines/*`, `src/modules/orchestrator/*` deve estar conforme este documento.

## 1. Posicionamento

Flow182/AvilaOps **não usa IA** — opera um **AI Operating Layer próprio**, com Ollama como backend inicial e providers plugáveis. Não é "chamada de modelo": é sistema de **roteamento e execução de inteligência modular**.

## 2. Visão em camadas

```text
┌─────────────────────────────────────────────┐
│                APPS LAYER                   │
│  Platform • Instagram • Flow182 • Internal  │
└─────────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────┐
│                AI GATEWAY                   │
│  (única interface pública de IA no sistema) │
└─────────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────┐
│                 AI ROUTER                   │
│  app context · mode · política de modelo    │
└─────────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────┐
│              CONTEXT BUILDER                │
│  RAG · MCP tools · prompt · permissions     │
└─────────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────┐
│               AI REGISTRY                   │
│  catálogo plugável de providers             │
└─────────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────┐
│              AI PROVIDERS                   │
│  OllamaProvider (ativo) · Groq · OpenAI     │
└─────────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────┐
│             INFRAESTRUTURA                  │
│  Ollama Servers / Nodes / Tunnels           │
│  (gemma4, llama3.3, mistral, etc.)          │
└─────────────────────────────────────────────┘
```

## 3. Os três eixos independentes

A arquitetura tem **três dimensões ortogonais** que NUNCA devem se misturar:

### Eixo 1 — IA Layer (inteligência)

- Gateway · Router · Registry · Provider
- Decide **como pensar**: qual modelo, qual provider, qual modo (ask/edit/agent)
- **Não sabe** sobre dados nem permissões

### Eixo 2 — Context Layer (o que ela vê)

- RAG · MCP tools · memory · prompt assembly
- Decide **o que entra no contexto** antes do modelo ser chamado
- **Não sabe** sobre roteamento de modelo

### Eixo 3 — Security Layer (o que ela pode)

- Roles · scopes · access rules · audit log
- Decide **se o pedido é permitido** antes do Context Builder montar nada
- **Não sabe** sobre IA — só sobre identidade e escopo

```text
                ┌────────────────────────────┐
                │        AI LAYER            │
                │ Gateway → Router → Model   │
                └────────────┬───────────────┘
                             │
                             ▼
                ┌────────────────────────────┐
                │      CONTEXT LAYER         │
                │  RAG • MCP • Prompt        │
                └────────────┬───────────────┘
                             │
                             ▼
                ┌────────────────────────────┐
                │      SECURITY LAYER        │
                │  Permissions / Scopes      │
                └────────────────────────────┘
```

## 4. Fluxo real de uma request

Exemplo: **"Platform pede resposta de IA"**

```text
Platform
  ↓
AI Gateway              (única porta de entrada)
  ↓
AI Router               (app=platform, mode=agent, model=gemma4:31b, provider=ollama)
  ↓
Context Builder         (RAG público + tools=[]  OR  RAG total + tools=[db,calendar,...])
  ↓
AI Registry             (resolve OllamaProvider)
  ↓
OllamaProvider          (executa)
  ↓
Ollama Server :11434    (gera resposta)
  ↓
resposta volta
```

## 5. O que esta arquitetura entrega

### Desacoplamento total

- App não sabe de IA
- IA não sabe de app
- Provider não sabe contexto
- Context não sabe modelo
- Security não sabe nenhum dos três

### Evolução sem refatoração

Adicionar Groq, OpenAI, novos nodes Ollama, modelos por demanda — **sem tocar em apps**. Tudo se pluga no Registry.

### Controle centralizado

Router é o cérebro. Lá moram:

- Política por app (Platform ≠ Flow182 ≠ Instagram)
- Política por modo (ask vs edit vs agent)
- Política de custo/latência (Fase 15)
- Fallback lógico (futuro)

### Infra preparada para escala

Hoje: 1 Ollama. Amanhã: cluster + load balance + roteamento por capacidade — **sem mudar contrato**.

## 6. Regra de ouro

> **IA decide "como pensar".**
> **Context decide "o que ela vê".**
> **Security decide "o que ela pode".**

Misturar essas três responsabilidades em qualquer camada é dívida arquitetural. Quem mistura cria o "modo admin no prompt" que vaza dados em produção.

## 7. O modelo NUNCA deveria saber

- Se o usuário é admin
- Se tem acesso total ou parcial
- Se pode acessar banco / email / calendar
- Se está em sandbox ou produção

Tudo isso é decidido **antes** dele receber o contexto. O modelo só vê o que sobrou depois de Security + Context filtrarem.

## 8. Mapeamento para o roadmap

| Camada | Fase principal | Status |
|---|---|---|
| AI Gateway | implícita em todas | em uso |
| AI Router | [Fase 15](../Fase%2015%20-%20Router%20de%20IA.md) | TODO |
| AI Registry | [Fase 14](../Fase%2014%20-%20Multi-LLM.md) | TODO |
| Context Builder · RAG | [Fase 02](../Fase%2002%20-%20RAG%20%28mem%C3%B3ria%20inteligente%29.md) · [Fase 11](../Fase%2011%20-%20Embeddings%20reais.md) | parcial |
| Context Builder · MCP | [Fase 03](../Fase%2003%20-%20MCP%20%28Execu%C3%A7%C3%A3o%20das%20a%C3%A7%C3%B5es%29.md) | em uso |
| Security Layer | [Fase 29](../Fase%2029%20-%20Seguranca.md) · [Fase 30](../Fase%2030%20-%20Multi-tenant.md) | parcial |
| Cache · Observability | [Fase 16](../Fase%2016%20-%20Cache%20inteligente%20de%20IA.md) · [Fase 17](../Fase%2017%20-%20Observability.md) | TODO |

## 9. Documentos relacionados

- [CAMADAS.md](CAMADAS.md) — papel de cada camada sem ambiguidade
- [CONTEXT_BUILDER.md](CONTEXT_BUILDER.md) — RAG + MCP + permissões em detalhe
- [REGRAS.md](REGRAS.md) — regras de ouro e antipadrões
- [INFRA.md](INFRA.md) — estado operacional do Registry, providers ativos, probe e checklist de boot
- [docs/Builder/](../Builder/) — spec do chat/builder (consumidor #1 desta arquitetura)
