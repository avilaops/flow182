# 🔗 Guia: Conectar Workflow n8n - Flow182 Agents

## Passos para Conectar o HTTP Request ao Chat Trigger

### 1️⃣ Conectar os Nós

No canvas do n8n, você verá 5 nós:

```
┌─────────────────────┐
│ Execute workflow    │ (trigger manual)
└─────────────────────┘

┌─────────────────────┐
│ When chat message   │ (trigger chat)
│     received        │
└─────────────────────┘
         │
         │ CONECTE AQUI ⬇️
         │
         ▼
┌─────────────────────┐
│   HTTP Request      │
│ POST: /api/v1/ai/   │
│       agent         │
└─────────────────────┘
```

**Como fazer:**
1. Clique e segure no **círculo pequeno à direita** do nó "When chat message received"
2. Arraste até o **círculo à esquerda** do nó "HTTP Request"
3. Solte para criar a conexão

✅ Agora você verá uma linha conectando os dois nós!

---

### 2️⃣ Configurar Dados Dinâmicos

Abra o nó "HTTP Request" (duplo clique) e edite o campo **"task"**:

**De:**
```json
"Test task from n8n"
```

**Para:**
```json
{{ $json.chatInput }}
```

Isso faz a mensagem do chat ser enviada para o agent!

---

### 3️⃣ Adicionar Nó de Resposta (Opcional)

Para mostrar a resposta do agent no chat:

1. Clique em **"+"** para adicionar novo nó
2. Procure por **"Respond to Webhook"** ou **"Edit Fields"**
3. Conecte: HTTP Request → Nó de Resposta
4. Configure para mostrar `{{ $json.result }}`

---

### 4️⃣ Testar o Workflow

1. Clique em **"Execute workflow"** (botão vermelho superior)
2. No painel Chat (lateral), digite: **"What is LangChain?"**
3. Aguarde ~1-2 minutos (agent processando)
4. Verifique a resposta!

---

## 🎨 Configuração Avançada (Opcional)

### Selecionar Agent Dinamicamente

No body do HTTP Request, você pode adicionar lógica para escolher o agent:

```json
{
  "agentType": "{{ $json.agentType || 'general' }}",
  "task": "{{ $json.chatInput }}",
  "projectId": 1,
  "userId": 1,
  "options": {
    "provider": "auto",
    "temperature": 0.7
  }
}
```

### Comandos de Chat

O usuário pode enviar:
- `"debug: Como debugar Next.js?"` → usa debug agent
- `"review: Analise este código"` → usa code_review agent
- `"doc: Crie documentação"` → usa documentation agent

Adicione um nó **"Code"** antes do HTTP Request para parsear:

```javascript
const message = $input.item.json.chatInput;
const match = message.match(/^(\w+):\s*(.+)$/);

if (match) {
  return {
    agentType: match[1], // "debug", "review", etc
    task: match[2]        // resto da mensagem
  };
} else {
  return {
    agentType: 'general',
    task: message
  };
}
```

---

## ✅ Checklist de Validação

- [ ] Conexão visual entre "When chat message received" → "HTTP Request"
- [ ] Campo "task" usa `{{ $json.chatInput }}`
- [ ] Workflow executa sem erros
- [ ] Agent responde em ~1-2 minutos
- [ ] Resposta aparece no output

---

## 🐛 Troubleshooting

### ❌ "Cannot read property 'chatInput'"
**Solução:** Use `{{ $json.message }}` ou `{{ $input.item.json.chatInput }}`

### ❌ "Connection refused"
**Solução:** Verifique se o servidor Flow182 está rodando: `npm run dev`

### ❌ "Timeout after 120s"
**Solução:** Aumente timeout do HTTP Request para 300s (5 min):
- Abra HTTP Request node
- Options → Timeout → 300000

---

## 📤 Exportar Workflow Completo

Após configurar:

1. Clique no menu **"⋮"** (canto superior direito)
2. Selecione **"Download"**
3. Salve como: `n8n-flow182-agents-workflow.json`
4. Mova para: `docs/n8n-flow182-agents-workflow.json`

---

**🎉 Pronto! Seu workflow Flow182 Agents está configurado!**
