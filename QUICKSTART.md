# 🚀 Flow182 AI System - Quick Start Guide

## ⚡ Início Rápido (5 minutos)

### 1. Configuração Básica

```bash
# 1. Clone o repositório
git clone https://github.com/avilainc/flow182
cd flow182

# 2. Instale dependências
npm install

# 3. Configure variáveis de ambiente
cp .env.example .env
```

Edite `.env`:

```bash
# Mínimo para começar (Ollama local - gratuito)
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=gemma3:4b

# Opcional: Adicione API keys de providers pagos
# GROQ_API_KEY=gsk_...
# OPENAI_API_KEY=sk-...
# ANTHROPIC_API_KEY=sk-ant-...
```

### 2. Instalar Ollama (Gratuito)

```bash
# macOS/Linux
curl https://ollama.ai/install.sh | sh

# Windows
# Baixe de: https://ollama.ai/download

# Inicie Ollama
ollama serve

# Baixe modelo
ollama pull gemma3:4b
```

### 3. Primeiro Teste

```typescript
// app/test-ai.ts
import { ai } from '@/core/ai';

const result = await ai.complete({
  model: 'ollama:gemma3:4b',
  messages: [
    { role: 'user', content: 'Hello, world!' }
  ],
});

console.log(result.content);
// "Hello! How can I help you today?"
```

```bash
# Execute
npx tsx app/test-ai.ts
```

**✅ Funcionou? Parabéns! O sistema está pronto.**

## 🎯 Casos de Uso Comuns

### 1. Chat Assistente

```typescript
import { ai } from '@/core/ai';

async function chatAssistant(userMessage: string) {
  const result = await ai.complete({
    model: 'ollama:gemma3:4b',
    messages: [
      { role: 'system', content: 'You are a helpful assistant.' },
      { role: 'user', content: userMessage }
    ],
  });
  
  return result.content;
}

const response = await chatAssistant('How do I use React hooks?');
console.log(response);
```

### 2. Code Generator

```typescript
import { ai } from '@/core/ai';
import { smartModelRouter } from '@/core/ai/smart-router';

async function generateCode(description: string) {
  // Recomenda melhor modelo para código
  const rec = smartModelRouter.autoSelect(description);
  
  const result = await ai.complete({
    model: rec.model,
    messages: [
      { role: 'system', content: 'You are an expert programmer.' },
      { role: 'user', content: description }
    ],
  });
  
  return result.content;
}

const code = await generateCode(
  'Create a TypeScript function that validates email addresses'
);
console.log(code);
```

### 3. Template Generator

```typescript
import { templateGenerator } from '@/core/builder/template-generator';

async function createLandingPage() {
  const template = await templateGenerator.generate({
    name: 'My SaaS Landing',
    description: 'Modern landing page with pricing',
    category: 'landing',
    features: ['hero', 'features', 'pricing', 'cta'],
  });
  
  // Salva HTML
  fs.writeFileSync('landing.html', template.html);
  
  return template;
}

const template = await createLandingPage();
console.log('Template criado:', template.name);
```

### 4. Cost-Aware Processing

```typescript
import { ai } from '@/core/ai';
import { aiCostTracker } from '@/core/ai/cost-tracker';

async function processBatch(tasks: string[], maxBudget: number) {
  const userId = 1;
  
  for (const task of tasks) {
    const currentCost = aiCostTracker.getUserTotalCost(userId);
    
    if (currentCost >= maxBudget) {
      console.log('Budget limit reached!');
      break;
    }
    
    // Usa modelo gratuito
    await ai.complete({
      model: 'ollama:gemma3:4b',
      messages: [{ role: 'user', content: task }],
    });
  }
  
  const totalCost = aiCostTracker.getUserTotalCost(userId);
  console.log(`Processed with cost: $${totalCost.toFixed(4)}`);
}

await processBatch(['Task 1', 'Task 2', 'Task 3'], 1.0);
```

### 5. Model Comparison

```typescript
import { modelComparison } from '@/core/model-comparison';

async function findBestModel(prompt: string) {
  const report = await modelComparison.compareRecommended(prompt, 3);
  
  console.log('Fastest:', report.winner.fastest);
  console.log('Cheapest:', report.winner.cheapest);
  console.log('Best quality:', report.winner.longestResponse);
  
  return report;
}

const report = await findBestModel('Write a creative story');
console.log(modelComparison.formatReport(report));
```

## 📡 Usando APIs REST

### Chat Endpoint

```bash
curl -X POST http://localhost:3000/api/ai/chat-v2 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "model": "ollama:gemma3:4b",
    "messages": [
      {"role": "user", "content": "Hello!"}
    ]
  }'
```

### Recomendação de Modelo

```bash
curl -X POST http://localhost:3000/api/ai/recommend-model \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "prompt": "Generate TypeScript code",
    "priority": "quality"
  }'
```

### Comparar Modelos

```bash
curl -X POST http://localhost:3000/api/ai/compare \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "prompt": "Write a poem",
    "auto": true,
    "count": 3
  }'
```

## 🎨 Dashboard Web

Acesse o dashboard em: `http://localhost:3000/dashboard/ai`

Features:
- ✅ Seleção visual de modelos
- ✅ Recomendação automática
- ✅ Comparação de modelos
- ✅ Cost tracking visual
- ✅ Health status dos providers

## 🔧 Troubleshooting

### Ollama não conecta

```bash
# Verifica se está rodando
curl http://localhost:11434/api/version

# Se não responder, inicie:
ollama serve

# Teste manualmente
ollama run gemma3:4b "Hello"
```

### Provider não disponível

```typescript
// Verifica health de todos os providers
import { ai } from '@/core/ai';

const health = await ai.healthCheck();
console.log(health);
// { ollama: true, groq: false, openai: true, anthropic: false }
```

### Custos inesperados

```typescript
// Verifica custos acumulados
import { aiCostTracker } from '@/core/ai/cost-tracker';

const stats = aiCostTracker.getStats();
console.log('Total cost:', stats.totalCost);
console.log('By provider:', stats.byProvider);
console.log('By model:', stats.byModel);
```

### Rate limit excedido

```typescript
// Verifica uso de rate limits
import { providerRateLimiter } from '@/core/ai/provider-rate-limit';

const usage = providerRateLimiter.getUsage('openai');
console.log('Requests (last minute):', usage.requestsLastMinute);
console.log('Limit:', usage.limits?.requestsPerMinute);
```

## 📚 Próximos Passos

1. **Leia a documentação completa**: `AI_SYSTEM.md`
2. **Veja exemplos**: `examples/ai-system-examples.ts`
3. **Explore APIs**: `AI_STATUS.md`
4. **Adicione providers**: Veja seção "Adicionar Novo Provider"

## 💡 Dicas

### Performance

```typescript
// Use cache para respostas repetidas
// Cache hit = < 10ms vs 2000ms

const messages = [{ role: 'user', content: 'Same question' }];

// Primeira chamada: ~2s
await ai.complete({ model: 'ollama:gemma3:4b', messages });

// Segunda chamada: < 10ms (cache hit!)
await ai.complete({ model: 'ollama:gemma3:4b', messages });
```

### Custo

```typescript
// Ollama (local) = $0
// Groq (free tier) = $0
// GPT-3.5 Turbo = $0.0005/1k tokens
// GPT-4 = $0.03/1k tokens

// Para economizar, use modelos locais quando possível
const model = process.env.NODE_ENV === 'production'
  ? 'openai:gpt-4'
  : 'ollama:gemma3:4b';
```

### Qualidade

```typescript
// Use recomendação automática
const rec = smartModelRouter.autoSelect(prompt);

// Sistema escolhe automaticamente baseado em:
// - Tipo de tarefa (code, creative, analysis)
// - Complexidade
// - Prioridade (speed, quality, cost)
```

## 🎯 Checklist

- [ ] Ollama instalado e rodando
- [ ] Modelo gemma3:4b baixado
- [ ] `.env` configurado
- [ ] Primeiro teste funcionando
- [ ] Dashboard acessível
- [ ] Exemplos executados

**Tudo OK? Sistema pronto para uso! 🚀**

## 📞 Suporte

- **Documentação**: `AI_SYSTEM.md`
- **Status**: `AI_STATUS.md`
- **Exemplos**: `examples/ai-system-examples.ts`
- **Issues**: GitHub Issues

---

**Desenvolvido com ❤️ por AvilaOps**
