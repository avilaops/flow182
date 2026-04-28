# Context Builder — RAG, MCP e Permissões

> A camada que **90% dos sistemas de IA internos não têm** e por isso vazam dados, alucinam ferramentas, ou viram "modo admin no prompt".
> Companheiro de [ARQUITETURA.md](ARQUITETURA.md) e [CAMADAS.md](CAMADAS.md).

## 1. Por que existe

A camada de IA (Gateway → Router → Provider) **não deve carregar decisão de acesso a dados sensíveis**. Isso é uma dimensão ortogonal do sistema.

Existem **duas preocupações independentes** que muita gente mistura e depois vira dívida arquitetural:

| Preocupação | Responsável | Decide |
|---|---|---|
| Inteligência | AI Layer | qual modelo, como pensar |
| Acesso | Context + Security | o que ele pode ver, quais ferramentas |

O Context Builder é onde a segunda dimensão materializa.

## 2. O que ele monta

Para cada request, o Context Builder produz:

```ts
type BuiltContext = {
  systemPrompt: string;       // identidade + regras do agente
  userPrompt: string;         // o que o usuário pediu
  ragChunks: RagChunk[];      // documentos buscados respeitando escopo
  tools: ToolSpec[];          // MCP tools disponíveis (apenas as permitidas)
  memory: MemoryEntry[];      // memória contextual relevante
  meta: { app, userId, mode, scope };
};
```

**Crucial:** este objeto é o que o Provider envia ao modelo. Tudo que está aqui o modelo verá. Tudo que **não está**, ele não saberá que existe.

## 3. RAG (contexto / memória)

**É:** busca vetorial sobre documentos, histórico, dados internos.

**Faz:**

- Indexa documentos com embeddings ([Fase 11](../Fase%2011%20-%20Embeddings%20reais.md))
- Busca top-k chunks relevantes para a query
- **Filtra por escopo** antes de retornar (público vs interno vs pessoal)

**Não faz:**

- Não decide se o usuário tem acesso (Security)
- Não decide qual modelo vai consumir (Router)

**Escopos típicos:**

| Escopo | Conteúdo indexado |
|---|---|
| `public` | docs públicos, FAQs, marketing |
| `app:flow182` | docs do produto Flow182, templates |
| `app:platform` | dados internos da Platform |
| `user:{id}` | histórico/projetos/notas do usuário |
| `admin` | logs, métricas, dados sensíveis |

A query **sempre** carrega `allowedScopes` calculado pela Security antes da busca.

## 4. MCP (tools / actions)

**É:** funções externas que o modelo pode invocar (function calling / tool use).

**Faz:**

- Mantém registry de tools disponíveis no sistema
- Para cada request, **lista apenas as tools permitidas** ao escopo
- Declara assinatura/schema das tools no prompt do modelo

**Não faz:**

- Não executa a tool dentro do Context Builder (execução é em fluxo separado, com nova auth)
- Não decide se o usuário pode usar a tool (Security já filtrou antes da listagem)

**Tools típicas:**

- `db.read`, `db.write`
- `calendar.list`, `calendar.create`
- `email.send`, `email.search`
- `crm.lookup`
- `github.repo.read`, `github.deploy`
- `flow182.project.create`, `flow182.engine.build`

## 5. Permissões — onde "assistente pessoal com acesso total" mora

A frase **"assistente pessoal com acesso a tudo"** NÃO é configuração de:

- ❌ AI Router
- ❌ Ollama / provider
- ❌ Escolha de modelo

É um **contexto de permissões** que a Security calcula e o Context Builder consome.

**Exemplos de perfil:**

| Contexto | Tools | RAG scope | Modelo |
|---|---|---|---|
| Public Chat | `[]` | `public` | gemma4 padrão |
| Platform Admin | `[db.read, logs.search]` | `app:platform + admin` | gemma4 padrão |
| Personal Assistant | `[db.*, calendar.*, email.*, crm.*, github.*]` | `full system index + user:{me}` | gemma4 ou llama3.3 |

**Importante:** o **modelo é o mesmo**. O que muda é tools + RAG scope. Não existe "modelo admin" — existe **contexto admin**.

## 6. Construção concreta (pipeline)

```text
Router envia: { app, userId, mode, query }
       │
       ▼
[1] Security calcula scope+permissions  → { allowedScopes, allowedTools }
       │
       ▼
[2] RAG busca top-k chunks WHERE scope ∈ allowedScopes
       │
       ▼
[3] MCP lista tools WHERE name ∈ allowedTools
       │
       ▼
[4] Memory injeta histórico relevante (filtrado pelo mesmo scope)
       │
       ▼
[5] Prompt Compiler monta system+user+context+tools
       │
       ▼
[6] Entrega BuiltContext ao Registry → Provider
```

Cada passo é **isolado e testável**. Step 1 é a única porta de Security.

## 7. Pseudocódigo de referência

```ts
async function buildContext(req: AIRequest): Promise<BuiltContext> {
  // 1. Security — fora do escopo deste arquivo, mas chamado aqui
  const { allowedScopes, allowedTools } = await security.resolve(req);

  // 2. RAG
  const ragChunks = await rag.search(req.query, {
    scopes: allowedScopes,
    topK: req.mode === 'agent' ? 12 : 6,
  });

  // 3. MCP
  const tools = mcp.list().filter(t => allowedTools.includes(t.name));

  // 4. Memory
  const memory = await memory.recent(req.userId, { scopes: allowedScopes });

  // 5. Prompt
  const systemPrompt = compileSystemPrompt(req.app, req.mode);
  const userPrompt = req.query;

  return {
    systemPrompt,
    userPrompt,
    ragChunks,
    tools,
    memory,
    meta: { app: req.app, userId: req.userId, mode: req.mode, scope: allowedScopes },
  };
}
```

## 8. Regras invioláveis

1. **Nada de RAG sem escopo.** Toda query de RAG precisa de `allowedScopes` explícito. Default = `['public']`.
2. **Nada de tool sem allowlist.** Toda lista de MCP tools sai de filtro por `allowedTools`. Default = `[]`.
3. **Nunca use o modelo para autorizar.** O modelo nunca decide "posso fazer X?". Se está nas tools, está autorizado; se não, nem aparece.
4. **Tool execution re-valida.** Quando o modelo chama uma tool, a execução **revalida permissão** antes de rodar — defesa em profundidade.
5. **Audit log obrigatório.** Cada `BuiltContext` é logado (sem PII bruto): `{userId, app, mode, scopes, tools, ragHits}`.

## 9. Onde encaixa no roadmap

- RAG real: [Fase 02](../Fase%2002%20-%20RAG%20%28mem%C3%B3ria%20inteligente%29.md) + [Fase 11](../Fase%2011%20-%20Embeddings%20reais.md)
- MCP funcional: [Fase 03](../Fase%2003%20-%20MCP%20%28Execu%C3%A7%C3%A3o%20das%20a%C3%A7%C3%B5es%29.md)
- Orchestrator que orquestra Context+Router: [Fase 04](../Fase%2004-%20Orchestrador%20%28c%C3%A9rebro%29.md)
- Permissions/scope/audit: [Fase 29](../Fase%2029%20-%20Seguranca.md)
- Multi-tenant scopes: [Fase 30](../Fase%2030%20-%20Multi-tenant.md)
