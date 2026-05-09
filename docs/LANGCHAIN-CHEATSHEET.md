# 📝 LangChain + MCP + RAG - Cheat Sheet

## 🚀 Quick Start

### Instalar Dependências
```bash
npm install langchain @langchain/core @langchain/community @xenova/transformers
```

### Reiniciar Flow182
```bash
npm run dev
```

## 📡 API Endpoints

### Testar Agents
```bash
# Listar agents disponíveis
GET http://localhost:3183/api/v1/ai/agent

# Executar agent
POST http://localhost:3183/api/v1/ai/agent
{
  "agentType": "code_review|debug|refactor|documentation|rag|general",
  "task": "Sua tarefa aqui",
  "projectId": 1,
  "userId": 1
}
```

## 🤖 Agents Disponíveis

| Agent | Tipo | Uso |
|-------|------|-----|
| `general` | Versátil | Tarefas gerais |
| `code_review` | Análise | Review de código |
| `debug` | Debugging | Encontrar bugs |
| `refactor` | Refactoring | Melhorar código |
| `documentation` | Docs | Gerar documentação |
| `rag` | Q&A | Perguntas com contexto |

## 💻 Código TypeScript

### Criar Agent
```typescript
import { createAgent } from '@/core/ai/langchain-agents';

const agent = await createAgent({
  projectId: 1,
  userId: 1,
  tools: 'full',
  enableRAG: true
});

const result = await agent.call({ 
  input: 'Sua tarefa'  
});
```

### Usar Chain
```typescript
import { createRagChain } from '@/core/ai/langchain-chains';

const ragChain = await createRagChain({
  projectId: 1,
  userId: 1
});

const answer = await ragChain('Como fazer X?');
```

### RAG Search
```typescript
import { retrieveEnhanced } from '@/core/ai/enhanced-rag';

const results = await retrieveEnhanced({
  text: 'busca semântica',
  projectId: 1,
  hybridSearch: true,
  topK: 5
});
```

### Indexar Arquivos
```typescript
import { indexProjectFiles } from '@/core/ai/enhanced-rag';

await indexProjectFiles(projectId, [
  { path: 'file.ts', content: '...' }
]);
```

## 🔧 n8n Integration

### HTTP Request Node
```json
{
  "method": "POST",
  "url": "http://localhost:3183/api/v1/ai/agent",
  "body": {
    "agentType": "code_review",
    "task": "{{ $json.task }}",
    "projectId": 1,
    "userId": 1
  }
}
```

### Workflow Template
```
Trigger → HTTP Request (Agent) → Format → Action
```

## 🎯 Casos de Uso

### Code Review
```bash
curl -X POST http://localhost:3183/api/v1/ai/agent \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "code_review",
    "task": "Review src/app/page.tsx",
    "projectId": 1,
    "userId": 1
  }'
```

### Debug
```bash
curl -X POST http://localhost:3183/api/v1/ai/agent \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "debug",
    "task": "Erro: Cannot read property user",
    "projectId": 1,
    "userId": 1
  }'
```

### RAG Q&A
```bash
curl -X POST http://localhost:3183/api/v1/ai/agent \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "rag",
    "task": "Como implementar autenticação?",
    "projectId": 1,
    "userId": 1,
    "options": {
      "ragOptions": {
        "hybridSearch": true,
        "topK": 5
      }
    }
  }'
```

## 📚 Arquivos Principais

| Arquivo | Descrição |
|---------|-----------|
| `src/core/ai/langchain-models.ts` | Models wrapper |
| `src/core/ai/langchain-chains.ts` | Chains prontas |
| `src/core/ai/langchain-agents.ts` | Agents especializados |
| `src/core/ai/langchain-tools.ts` | MCP Tools |
| `src/core/ai/enhanced-rag.ts` | RAG + Vector Store |
| `src/app/api/v1/ai/agent/route.ts` | API endpoint |
| `examples/langchain-mcp-rag-examples.ts` | Exemplos |

## 🔍 Debug

### Ver Logs
Agents rodam em `verbose: true` em dev. Logs aparecem no terminal do Flow182.

### Testar API
```bash
# Status
curl http://localhost:3183/api/v1/ai/agent

# Teste simples
curl -X POST http://localhost:3183/api/v1/ai/agent \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "general",
    "task": "Hello",
    "projectId": 1,
    "userId": 1
  }'
```

## 🎨 Customização

### Agent Customizado
```typescript
const agent = await createAgent({
  projectId: 1,
  userId: 1,
  tools: 'advanced',
  systemPrompt: 'Você é especialista em...',
  enableMemory: true,
  maxIterations: 20
});
```

### Chain Customizada
```typescript
import { createCustomChain } from '@/core/ai/langchain-chains';

const chain = createCustomChain({
  systemPrompt: 'Sistema...',
  template: 'Template: {input}'
});
```

## 📖 Documentação Completa

- [LANGCHAIN-MCP-RAG.md](./LANGCHAIN-MCP-RAG.md) - Guia completo
- [LANGCHAIN-IMPLEMENTATION-SUMMARY.md](./LANGCHAIN-IMPLEMENTATION-SUMMARY.md) - Resumo
- [AI-QUICKSTART.md](./AI-QUICKSTART.md) - Setup IA básica

---

**Versão:** 1.0.0  
**Data:** 09/05/2026
