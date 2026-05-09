# Importar Workflow Flow182 no n8n

## 📋 Passos para Importar

### 1. Abrir Menu de Workflows
No n8n (http://localhost:5678):
- Clicar no menu hamburger (☰) no canto superior esquerdo
- Ou pressionar `Ctrl+O`

### 2. Importar do Arquivo
- Clicar em **"Import from file"**
- Navegar até: `d:\AvilaOps\opt\avilaops\apps\unified\flow182\docs\n8n-flow182-agents-complete.json`
- Ou arrastar o arquivo para a janela

### 3. Salvar e Ativar
- O workflow será aberto automaticamente
- Clicar em **"Save"** (Ctrl+S)
- Ativar o workflow com o toggle no canto superior direito

## 🔄 O que o Workflow Faz

```
┌─────────────────────────┐
│ When chat message       │
│ received                │
└──────────┬──────────────┘
           │
           │ chatInput
           ▼
┌─────────────────────────┐
│ HTTP Request            │
│ POST /api/v1/ai/agent   │
│ - agentType: general    │
│ - task: {{ chatInput }} │
└──────────┬──────────────┘
           │
           │ result
           ▼
┌─────────────────────────┐
│ Format Response         │
│ response = result       │
└─────────────────────────┘
```

## ✨ Funcionalidades Implementadas

### HTTP Request Node
- **URL**: `http://localhost:3183/api/v1/ai/agent`
- **Method**: POST
- **Headers**: Content-Type: application/json
- **Body**:
  - `agentType`: "general" (pode mudar para: code_review, debug, refactor, documentation, rag)
  - `task`: `{{ $json.chatInput }}` (dinâmico, vem do chat)
  - `projectId`: 1
  - `userId`: 1
- **Timeout**: 300000ms (5 minutos)

### Chat Trigger
- Webhook automático para receber mensagens
- Envia `chatInput` para o próximo nó

### Format Response
- Formata a resposta do agente
- Retorna para o usuário no chat

## 🧪 Testar o Workflow

### Via Chat (Recomendado)
1. Clicar em **"Test workflow"** (botão laranja no topo)
2. Abrir o painel **"Chat"** (lateral esquerda)
3. Enviar uma mensagem de teste:
   ```
   Create a TypeScript function to validate email addresses
   ```
4. Aguardar resposta do agente (pode levar 30-200s dependendo da task)

### Via Execute Workflow
1. Clicar em **"Execute workflow"** (botão vermelho no topo)
2. Ver resultado na aba **"Executions"**

## 🎯 Próximos Passos

### 1. Múltiplos Agentes
Criar workflows separados para cada tipo de agente:
- `flow182-code-review.json` → agentType: "code_review"
- `flow182-debug.json` → agentType: "debug"
- `flow182-refactor.json` → agentType: "refactor"
- `flow182-documentation.json` → agentType: "documentation"
- `flow182-rag.json` → agentType: "rag"

### 2. Roteamento Inteligente
Adicionar nó **"Switch"** para detectar intenção:
```javascript
// No nó Switch
if ($json.chatInput.includes('review') || $json.chatInput.includes('code quality')) {
  return 'code_review';
} else if ($json.chatInput.includes('bug') || $json.chatInput.includes('error')) {
  return 'debug';
}
// ... outros casos
```

### 3. Contexto do Projeto
Adicionar nó **"HTTP Request"** para buscar dados do projeto:
```
GET http://localhost:3183/api/v1/projects/{{ $json.projectId }}
```

## ⚙️ Customizações

### Mudar Agente Padrão
Editar o nó **"HTTP Request - Flow182 Agent"**:
- Clicar duas vezes no nó
- Em **Body Parameters**, encontrar `agentType`
- Mudar valor de "general" para outro:
  - `code_review` - Revisão de código
  - `debug` - Troubleshooting
  - `refactor` - Otimização de código
  - `documentation` - Geração de docs
  - `rag` - Busca semântica

### Adicionar Validação
Adicionar nó **"IF"** antes do HTTP Request:
```javascript
// Validar se chatInput não está vazio
{{ $json.chatInput && $json.chatInput.length > 0 }}
```

### Adicionar Logging
Adicionar nó **"HTTP Request"** paralelo para enviar logs:
```
POST http://localhost:3183/api/v1/logs
{
  "event": "agent_execution",
  "agentType": "{{ $json.agentType }}",
  "task": "{{ $json.chatInput }}",
  "timestamp": "{{ $now }}"
}
```

## 📊 Métricas de Performance

| Agente | Tempo Médio | Caso de Uso |
|--------|-------------|-------------|
| general | 37.8s | Perguntas gerais |
| code_review | 129.9s | Análise de código |
| debug | 227.3s | Troubleshooting |
| refactor | 151.8s | Otimização |
| documentation | 196.8s | Geração de docs |
| rag | 53.8s | Busca semântica ⚡ |

---

**Criado**: 09/05/2026 por GitHub Copilot  
**Versão**: 1.0
