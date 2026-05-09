# 🤖 LangChain + MCP + RAG - Guia Completo

## 📚 Visão Geral

Sistema completo de IA que integra:
- **LangChain** - Orquestração de IA, chains e agents
- **MCP (Model Context Protocol)** - Ações estruturadas (criar arquivos, rodar comandos)
- **RAG (Retrieval Augmented Generation)** - Busca semântica de contexto

## 🎯 Componentes Criados

### 1. LangChain Models (`src/core/ai/langchain-models.ts`)

Wrapper dos provedores Flow182 para LangChain:

```typescript
import { createOllamaModel, createAutoModel } from '@/core/ai/langchain-models';

// Modelo local (Ollama)
const model = createOllamaModel();

// Auto-fallback (tenta todos os provedores)
const autoModel = createAutoModel();

// Usar modelo
const response = await model.invoke([
  { role: 'user', content: 'Hello!' }
]);
```

### 2. LangChain Chains (`src/core/ai/langchain-chains.ts`)

Workflows prontos para uso:

#### Conversational Chain (com memória)

```typescript
import { createConversationalChain } from '@/core/ai/langchain-chains';

const chain = createConversationalChain({
  systemPrompt: 'Você é um assistente de desenvolvimento'
});

await chain.call({ input: 'Oi, como criar um componente React?' });
await chain.call({ input: 'E com TypeScript?' }); // Lembra do contexto anterior
```

#### RAG Chain (busca contexto antes de responder)

```typescript
import { createRagChain } from '@/core/ai/langchain-chains';

const ragChain = await createRagChain({
  userId: 1,
  projectId: 123,
  topK: 5
});

const answer = await ragChain('Como implementar autenticação neste projeto?');
// Busca automaticamente em templates, blocos, arquivos do projeto
```

#### Code Generation Chain

```typescript
import { createCodeGenerationChain } from '@/core/ai/langchain-chains';

const codeChain = createCodeGenerationChain({
  language: 'TypeScript',
  framework: 'Next.js',
  includeTests: true
});

const code = await codeChain.invoke({
  task: 'Criar um Card component responsivo'
});
```

### 3. Enhanced RAG (`src/core/ai/enhanced-rag.ts`)

RAG com embeddings semânticos:

```typescript
import { retrieveEnhanced, indexProjectFiles } from '@/core/ai/enhanced-rag';

// Indexar arquivos do projeto
await indexProjectFiles(projectId, [
  { path: 'src/app/page.tsx', content: '...' },
  { path: 'README.md', content: '...' }
]);

// Buscar com semântica
const results = await retrieveEnhanced({
  text: 'autenticação com JWT',
  projectId: 123,
  hybridSearch: true, // Combina semântico + lexical
  topK: 5
});
```

### 4. MCP Tools (`src/core/ai/langchain-tools.ts`)

Ferramentas para Agents executarem ações:

```typescript
import { createFullToolset } from '@/core/ai/langchain-tools';

const tools = createFullToolset(projectId, userId);
// Disponível: read_file, create_file, edit_file, search_code, run_command
```

### 5. LangChain Agents (`src/core/ai/langchain-agents.ts`)

Agents especializados:

#### Agent Geral

```typescript
import { createAgent } from '@/core/ai/langchain-agents';

const agent = await createAgent({
  projectId: 123,
  userId: 1,
  tools: 'full', // safe, full, advanced
  enableRAG: true,
  enableMemory: true
});

const result = await agent.call({
  input: 'Crie um arquivo README.md documentando o projeto'
});
```

#### Code Review Agent

```typescript
import { createCodeReviewAgent } from '@/core/ai/langchain-agents';

const reviewer = await createCodeReviewAgent(projectId, userId);

const review = await reviewer.call({
  input: 'Review src/app/api/users/route.ts'
});
```

#### Debug Agent

```typescript
import { createDebugAgent } from '@/core/ai/langchain-agents';

const debugger = await createDebugAgent(projectId, userId);

const solution = await debugger.call({
  input: 'O formulário de login não está validando emails corretamente'
});
```

## 📡 API Endpoints

### POST /api/v1/ai/agent

Executa agents via HTTP:

```bash
curl http://localhost:3183/api/v1/ai/agent -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "code_review",
    "task": "Review src/app/page.tsx",
    "projectId": 1,
    "userId": 1
  }'
```

**Agent Types:**
- `general` - Agent versátil
- `code_review` - Análise de código
- `debug` - Debugging
- `refactor` - Refactoring
- `documentation` - Documentação
- `rag` - Com busca semântica

### GET /api/v1/ai/agent

Lista agents disponíveis e exemplos:

```bash
curl http://localhost:3183/api/v1/ai/agent
```

## 🔧 Integração n8n

### Workflow 1: Code Review Automático

```
1. GitHub Trigger (Pull Request criado)
   ↓
2. HTTP Request → Flow182 Agent API
   POST /api/v1/ai/agent
   {
     "agentType": "code_review",
     "task": "Review PR files",
     "projectId": {{ $json.repository.id }},
     "userId": 1
   }
   ↓
3. GitHub Comment (postar review)
```

### Workflow 2: Debug Assistant

```
1. Webhook Trigger (issue com label "bug")
   ↓
2. HTTP Request → Flow182 Agent API
   POST /api/v1/ai/agent
   {
     "agentType": "debug",
     "task": {{ $json.issue.body }},
     "projectId": 1,
     "userId": 1
   }
   ↓
3. Slack Notification (enviar solução)
```

### Workflow 3: RAG Q&A

```
1. Manual Trigger / Chat Input
   ↓
2. HTTP Request → Flow182 Agent API
   POST /api/v1/ai/agent
   {
     "agentType": "rag",
     "task": {{ $json.question }},
     "projectId": 1,
     "userId": 1,
     "options": {
       "ragOptions": {
         "hybridSearch": true,
         "topK": 5
       }
     }
   }
   ↓
3. Return Response
```

## 🎨 Exemplos Práticos

### Exemplo 1: Agent que Cria Componente React

```typescript
import { createAgent } from '@/core/ai/langchain-agents';

const agent = await createAgent({
  projectId: 1,
  userId: 1,
  tools: 'advanced'
});

const result = await agent.call({
  input: `
Crie um componente Button React em src/components/Button.tsx com:
- TypeScript
- TailwindCSS
- Variants: primary, secondary, danger
- Props: label, onClick, disabled
- Inclua testes em Button.test.tsx
`
});

console.log(result.output);
// Agent vai:
// 1. Criar Button.tsx
// 2. Criar Button.test.tsx
// 3. Retornar confirmação
```

### Exemplo 2: Debug com RAG

```typescript
import { createDebugAgent } from '@/core/ai/langchain-agents';

const debugAgent = await createDebugAgent(1, 1);

const solution = await debugAgent.call({
  input: `
Erro: "Cannot read property 'user' of undefined" em src/app/dashboard/page.tsx linha 42.
O que pode estar causando isso?
`
});

// Agent vai:
// 1. Buscar código relacionado via RAG
// 2. Ler dashboard/page.tsx
// 3. Analisar contexto
// 4. Sugerir correção específica
```

### Exemplo 3: Refactoring Guiado

```typescript
import { createRefactoringAgent } from '@/core/ai/langchain-agents';

const refactorAgent = await createRefactoringAgent(1, 1);

await refactorAgent.call({
  input: `
Refatore src/utils/api.ts para:
1. Usar async/await ao invés de .then()
2. Adicionar error handling
3. Extrair lógica de retry para função separada
4. Adicionar tipos TypeScript
`
});

// Agent vai fazer mudanças incrementais e seguras
```

## 📊 Comparação de Abordagens

| Abordagem | Quando Usar | Exemplo |
|-----------|-------------|---------|
| **Chain Simples** | Tarefas diretas sem contexto | Gerar texto, traduzir |
| **RAG Chain** | Perguntas sobre documentação/código | "Como fazer X neste projeto?" |
| **Agent Básico** | Tarefas que requerem 1-2 ferramentas | Ler arquivo e resumir |
| **Agent RAG** | Tarefas complexas com pesquisa | Debug, code review, refactoring |
| **Agent Especializado** | Fluxos específicos e recorrentes | Code review em PRs |

## 🚀 Setup e Instalação

### Dependências Necessárias

Adicionar ao `package.json`:

```json
{
  "dependencies": {
    "langchain": "^0.3.0",
    "@langchain/core": "^0.3.0",
    "@langchain/community": "^0.3.0",
    "@xenova/transformers": "^2.17.0"
  }
}
```

Instalar:

```bash
npm install langchain @langchain/core @langchain/community @xenova/transformers
```

### Configuração `.env.local`

Já configurado automaticamente! Usa os mesmos provedores de IA.

## 🧪 Testes

### Testar Agent via API

```bash
# Listar agents disponíveis
curl http://localhost:3183/api/v1/ai/agent

# Executar code review
curl http://localhost:3183/api/v1/ai/agent -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "code_review",
    "task": "Review this code: export function add(a, b) { return a + b }",
    "projectId": 1,
    "userId": 1
  }'
```

## 📚 Recursos Adicionais

- [LangChain Docs](https://js.langchain.com/docs/)
- [MCP Spec](https://spec.modelcontextprotocol.io/)
- [RAG Tutorial](https://python.langchain.com/docs/tutorials/rag/)

## 🎯 Próximos Passos

1. ✅ Instalar dependências: `npm install langchain @langchain/core`
2. ⏳ Testar agent via API
3. ⏳ Criar workflow n8n usando agents
4. ⏳ Indexar arquivos do projeto no RAG
5. ⏳ Customizar agents para casos específicos

---

**Criado:** 09/05/2026  
**Versão:** 1.0.0  
**Status:** ✅ Pronto para uso
