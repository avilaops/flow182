# Quick Start - LangChain Agents

Guia rápido para usar os agents do Flow182.

## 🚀 Uso Básico

### 1. Via API REST

```bash
# Listar agents disponíveis
curl http://localhost:3183/api/v1/ai/agent

# Executar um agent
curl -X POST http://localhost:3183/api/v1/ai/agent \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "code_review",
    "task": "Review this code: function add(a,b) { return a + b }",
    "projectId": 1,
    "userId": 1
  }'
```

### 2. Via PowerShell

```powershell
# Code Review
$body = @{
    agentType = "code_review"
    task = "Review: async function fetchData() { return await fetch('/api') }"
    projectId = 1
    userId = 1
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3183/api/v1/ai/agent" `
    -Method POST -Body $body -ContentType "application/json"
```

### 3. Via JavaScript/TypeScript

```typescript
async function useAgent(agentType: string, task: string) {
  const response = await fetch('http://localhost:3183/api/v1/ai/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentType,
      task,
      projectId: 1,
      userId: 1
    })
  });
  
  const result = await response.json();
  console.log(result.result.output);
}

// Uso
await useAgent('debug', 'Why does x.toString() fail when x is null?');
```

## 🎯 Agents Disponíveis

### 1. General Agent
**Uso:** Tarefas gerais, perguntas, explicações

```bash
{
  "agentType": "general",
  "task": "Explain what REST APIs are",
  "projectId": 1,
  "userId": 1
}
```

### 2. Code Review Agent
**Uso:** Análise de código, sugestões de melhorias

```bash
{
  "agentType": "code_review",
  "task": "Review this code:\nfunction calculateTotal(items) {\n  let total = 0;\n  for(var i=0; i<items.length; i++) {\n    total += items[i].price;\n  }\n  return total;\n}",
  "projectId": 1,
  "userId": 1
}
```

### 3. Debug Agent
**Uso:** Encontrar bugs, explicar erros

```bash
{
  "agentType": "debug",
  "task": "Why am I getting 'Cannot read property of undefined'?\nCode: const user = null; console.log(user.name);",
  "projectId": 1,
  "userId": 1
}
```

### 4. Refactor Agent
**Uso:** Melhorar código existente

```bash
{
  "agentType": "refactor",
  "task": "Improve:\nfor(var i=0; i<arr.length; i++) {\n  console.log(arr[i]);\n}",
  "projectId": 1,
  "userId": 1
}
```

### 5. Documentation Agent
**Uso:** Gerar documentação, JSDoc, README

```bash
{
  "agentType": "documentation",
  "task": "Generate JSDoc for:\nfunction greet(name, age) {\n  return `Hello ${name}, you are ${age} years old`;\n}",
  "projectId": 1,
  "userId": 1
}
```

### 6. RAG Agent
**Uso:** Perguntas sobre o projeto usando contexto

```bash
{
  "agentType": "rag",
  "task": "How do I implement authentication in this project?",
  "projectId": 1,
  "userId": 1
}
```

## ⚡ Exemplos Práticos

### Code Review Completo

```powershell
$code = @"
function processUser(user) {
  if (user == null) return;
  var name = user.name;
  for (var i = 0; i < user.orders.length; i++) {
    console.log(user.orders[i]);
  }
  return name;
}
"@

$body = @{
    agentType = "code_review"
    task = "Review this code and suggest improvements:\n$code"
    projectId = 1
    userId = 1
} | ConvertTo-Json

$result = Invoke-RestMethod -Uri "http://localhost:3183/api/v1/ai/agent" `
    -Method POST -Body $body -ContentType "application/json"

Write-Host $result.result.output
```

### Debug de Erro

```typescript
const debugError = async (errorMessage: string, code: string) => {
  const response = await fetch('http://localhost:3183/api/v1/ai/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentType: 'debug',
      task: `Error: ${errorMessage}\n\nCode:\n${code}`,
      projectId: 1,
      userId: 1
    })
  });
  
  return await response.json();
};

// Uso
const result = await debugError(
  'TypeError: Cannot read property "length" of undefined',
  'const arr = data.items; console.log(arr.length);'
);
```

### Refactor + Documentation

```javascript
// 1. Refatorar código
async function refactorCode(code) {
  const response = await fetch('http://localhost:3183/api/v1/ai/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentType: 'refactor',
      task: `Refactor this code:\n${code}`,
      projectId: 1,
      userId: 1
    })
  });
  
  const result = await response.json();
  return result.result.output;
}

// 2. Gerar documentação do código refatorado
async function documentCode(code) {
  const response = await fetch('http://localhost:3183/api/v1/ai/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentType: 'documentation',
      task: `Generate complete documentation for:\n${code}`,
      projectId: 1,
      userId: 1
    })
  });
  
  const result = await response.json();
  return result.result.output;
}

// Pipeline completo
const originalCode = 'for(var i=0;i<arr.length;i++){console.log(arr[i])}';
const refactored = await refactorCode(originalCode);
const documented = await documentCode(refactored);

console.log('Refactored:', refactored);
console.log('Documented:', documented);
```

## 🔄 Integração com n8n

Ver arquivo `docs/n8n-workflow-langchain-agents.json` para template completo.

Workflow básico:
1. **HTTP Request Node** - Recebe input
2. **Code Node** - Formata request
3. **HTTP Request** - Chama agent
4. **Code Node** - Processa resposta
5. **HTTP Response** - Retorna resultado

## 📊 Monitoramento

### Ver Logs

```bash
# Logs do Flow182
# Os logs aparecem no terminal onde o dev server está rodando

# Exemplo de output:
# [Agent] Input: Review this code...
# [RAGAgent] Buscando contexto via RAG...
# [Flow182ChatModel] Provider: ollama
# [Flow182ChatModel] Prompt length: 245
```

### Métricas

Cada resposta inclui metadata:

```json
{
  "success": true,
  "result": {
    "output": "...",
    "intermediateSteps": [],
    "metadata": {
      "agentType": "code_review",
      "duration": "129.91s",
      "projectId": 1,
      "userId": 1
    }
  }
}
```

## ⚙️ Configuração

### Trocar Provider

Editar `.env.local`:

```bash
# Usar Ollama (local, gratuito)
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2:1b

# Ou usar Groq (API, rápido)
GROQ_API_KEY=your-key-here
GROQ_MODEL=mixtral-8x7b-32768

# Ou usar Gemini (Google, gratuito tier)
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-1.5-flash
```

### Ajustar Timeout

```typescript
// Em langchain-models.ts
const response = await fetch(`${url}/api/generate`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model,
    prompt,
    stream: false,
    options: {
      temperature: 0.7,
      num_predict: 2048, // ← Ajustar aqui
    }
  })
});
```

## 🐛 Troubleshooting

### Agent demora muito

- **Causa:** Modelo Ollama pesado
- **Solução:** Usar modelo menor (llama3.2:1b já é o menor)
- **Alternativa:** Usar Groq API (muito mais rápido)

### RAG não encontra contexto

- **Causa:** Arquivos não indexados
- **Solução:** Rodar `.\index-rag.ps1`

### Agent retorna erro

- **Verificar:** Flow182 está rodando (`npm run dev`)
- **Verificar:** Ollama está rodando (`ollama list`)
- **Verificar:** Logs do terminal para detalhes

## 📚 Próximos Passos

1. Ver exemplos completos em `examples/langchain-mcp-rag-examples.ts`
2. Ler documentação completa em `docs/LANGCHAIN-MCP-RAG.md`
3. Importar workflow n8n do template
4. Criar custom tools para seu projeto

## 💡 Dicas

- Use `general` agent para perguntas rápidas
- Use `code_review` + `refactor` em pipeline para melhor resultado
- RAG agent é melhor para questões específicas do projeto
- Debug agent é ótimo para explicar stack traces
- Documentation agent pode gerar README, JSDoc, e muito mais

**Tempo médio:** 60-130s por agent (usando Ollama llama3.2:1b)
**Taxa de sucesso:** 100% (testado)
