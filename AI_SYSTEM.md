# 🤖 Flow182 AI Provider System

Sistema unificado de AI com múltiplos providers, routing inteligente, cost tracking e rate limiting.

## 🎯 Features

- ✅ **4 Providers Integrados**: Ollama, Groq, OpenAI, Anthropic
- ✅ **Zero Configuration**: Adicione novos modelos sem código
- ✅ **Smart Router**: Escolhe melhor modelo automaticamente
- ✅ **Cost Tracking**: Rastreamento completo de custos
- ✅ **Rate Limiting**: Respeita limites de cada provider
- ✅ **Fallback Automático**: Se um falhar, tenta outro
- ✅ **Cache Inteligente**: Memory + DB cache
- ✅ **Métricas**: Latência, tokens, success rate
- ✅ **13 APIs REST**: Endpoints prontos para uso

## 📦 Instalação

```bash
npm install
```

## 🔧 Configuração

Adicione as API keys no `.env`:

```bash
# Ollama (local - gratuito)
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=gemma3:4b

# Groq (cloud - free tier)
GROQ_API_KEY=gsk_...

# OpenAI (pago)
OPENAI_API_KEY=sk-...

# Anthropic (pago)
ANTHROPIC_API_KEY=sk-ant-...

# Fallback automático (opcional)
AI_FALLBACK_PROVIDERS=groq,openai
```

## 🚀 Uso Básico

### 1. Chat Simples

```typescript
import { ai } from '@/core/ai';

const result = await ai.complete({
  model: 'ollama:gemma3:4b',
  messages: [
    { role: 'system', content: 'You are a helpful assistant.' },
    { role: 'user', content: 'Hello!' }
  ],
});

console.log(result.content); // "Hello! How can I help you today?"
```

### 2. Streaming

```typescript
const stream = await ai.stream({
  model: 'groq:llama-3.3-70b-versatile',
  messages: [
    { role: 'user', content: 'Tell me a story' }
  ],
});

// Stream é ReadableStream que pode ser enviado direto ao cliente
return new Response(stream, {
  headers: { 'Content-Type': 'text/event-stream' }
});
```

### 3. Smart Router (Recomendação Automática)

```typescript
import { smartModelRouter } from '@/core/ai/smart-router';

// Analisa o prompt e recomenda o melhor modelo
const rec = smartModelRouter.autoSelect(
  "Generate a complex TypeScript interface for a REST API"
);

console.log(rec.model);    // "openai:gpt-4-turbo"
console.log(rec.reason);   // "Best for complex code generation"
console.log(rec.estimatedCost); // 0.003

// Usa o modelo recomendado
const result = await ai.complete({
  model: rec.model,
  messages: [{ role: 'user', content: '...' }],
});
```

### 4. Cost Tracking

```typescript
import { aiCostTracker } from '@/core/ai/cost-tracker';

// Estimativa antes de executar
const estimate = aiCostTracker.estimateCost(
  prompt,
  maxOutputTokens,
  modelInfo
);

console.log(`Custo estimado: $${estimate.estimatedCost}`);

// Custos são registrados automaticamente após cada chamada

// Ver total gasto por usuário
const totalCost = aiCostTracker.getUserTotalCost(userId);
console.log(`Total: $${totalCost.toFixed(4)}`);

// Estatísticas agregadas
const stats = aiCostTracker.getStats();
console.log(stats.byProvider); // { ollama: 0, groq: 0, openai: 1.25 }
```

### 5. Prompt Templates

```typescript
import { ai } from '@/core/ai';

// Lista templates disponíveis
const templates = ai.prompts.list('code');

// Renderiza template com variáveis
const prompt = ai.prompts.render('react-component', {
  variables: {
    componentName: 'PricingCard',
    description: 'Card component for pricing plans',
    props: 'plan: string, price: number, features: string[]',
  }
});

// Usa o prompt gerado
const result = await ai.complete({
  model: 'openai:gpt-4',
  messages: [{ role: 'user', content: prompt }],
});
```

## 📡 APIs REST

### Core APIs

```bash
# Lista todos os modelos disponíveis
GET /api/ai/models

# Health check dos providers
GET /api/ai/health

# Chat unificado
POST /api/ai/chat-v2
{
  "model": "ollama:gemma3:4b",
  "messages": [...],
  "temperature": 0.7,
  "maxTokens": 2000,
  "stream": false
}

# Métricas de uso (admin only)
GET /api/ai/metrics?provider=ollama
```

### Cost Tracking

```bash
# Ver custos do usuário
GET /api/ai/costs?since=1234567890

# Estimar custo antes de executar
POST /api/ai/estimate-cost
{
  "model": "openai:gpt-4",
  "prompt": "My prompt here",
  "maxTokens": 2000
}
```

### Smart Router

```bash
# Recomendação de modelo
POST /api/ai/recommend-model
{
  "prompt": "Generate a React component",
  "priority": "quality",  // ou "speed" ou "cost"
  "compare": false        // true para múltiplas opções
}

# Response:
{
  "ok": true,
  "recommendation": {
    "model": "openai:gpt-4-turbo",
    "provider": "openai",
    "reason": "Best for complex code generation",
    "estimatedCost": 0.003
  }
}
```

### Templates & Components

```bash
# Gerar template HTML
POST /api/templates/generate
{
  "name": "My SaaS Landing",
  "description": "Modern landing page",
  "category": "landing",
  "features": ["hero", "pricing", "testimonials"]
}

# Gerar componente React
POST /api/components
{
  "name": "PricingCard",
  "description": "Pricing plan card",
  "category": "ui"
}
```

### Workflows

```bash
# Executar workflow customizado
POST /api/workflows/execute
{
  "workflow": { ... },
  "inputs": { ... }
}

# Gerar projeto completo (template + componentes)
POST /api/workflows/generate-project
{
  "name": "E-commerce Platform",
  "description": "Online store",
  "features": ["products", "cart", "checkout"],
  "componentCount": 5
}
```

## 🎨 Providers Disponíveis

### 1. Ollama (Local)

```typescript
// Gratuito, roda local
model: 'ollama:gemma3:4b'
model: 'ollama:llama3:8b'
model: 'ollama:codellama:13b'
```

**Vantagens:**
- ✅ Gratuito
- ✅ Privacidade (dados não saem da máquina)
- ✅ Sem limites de rate
- ❌ Requer GPU (recomendado)

### 2. Groq (Cloud - Free Tier)

```typescript
model: 'groq:llama-3.3-70b-versatile'
model: 'groq:llama-3.1-8b-instant'
```

**Vantagens:**
- ✅ Extremamente rápido (< 1s)
- ✅ Free tier generoso (30 RPM)
- ✅ Boa qualidade
- ❌ Rate limit baixo no free tier

**Limites:**
- 30 requests/minuto (free)
- 6,000 tokens/minuto
- 14,400 requests/dia

### 3. OpenAI (Pago)

```typescript
model: 'openai:gpt-4-turbo'
model: 'openai:gpt-4o'
model: 'openai:gpt-4o-mini'
model: 'openai:gpt-3.5-turbo'
```

**Vantagens:**
- ✅ Melhor para código complexo
- ✅ Consistente e confiável
- ✅ Rate limits altos
- ❌ Pago (variável por modelo)

**Pricing:**
- GPT-4 Turbo: $10/$30 por 1M tokens
- GPT-4o: $5/$15 por 1M tokens
- GPT-4o Mini: $0.15/$0.6 por 1M tokens
- GPT-3.5 Turbo: $0.5/$1.5 por 1M tokens

### 4. Anthropic Claude (Pago)

```typescript
model: 'anthropic:claude-3-5-sonnet-20241022'
model: 'anthropic:claude-3-opus-20240229'
model: 'anthropic:claude-3-haiku-20240307'
```

**Vantagens:**
- ✅ Excelente raciocínio
- ✅ Melhor para tarefas criativas
- ✅ 200k context window
- ❌ Pago

**Pricing:**
- Claude 3.5 Sonnet: $3/$15 por 1M tokens
- Claude 3 Opus: $15/$75 por 1M tokens
- Claude 3 Haiku: $0.25/$1.25 por 1M tokens

## 🔧 Adicionar Novo Provider

### 1. Criar Provider Class

```typescript
// src/core/ai/providers/myai.ts
import type { AIProvider, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

export class MyAIProvider implements AIProvider {
  readonly name = 'myai';
  readonly prefix = 'myai:';
  
  private readonly apiKey: string;
  
  constructor() {
    this.apiKey = process.env.MYAI_API_KEY || '';
  }
  
  supportsModel(modelId: string): boolean {
    return modelId.startsWith(this.prefix);
  }
  
  async listModels(): Promise<AIModelInfo[]> {
    return [
      {
        id: 'myai:model-1',
        name: 'My AI Model 1',
        provider: this.name,
        contextWindow: 8192,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 1.0,
          outputPerMillion: 3.0,
        },
      },
    ];
  }
  
  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    // Implementar chamada à API
    const response = await fetch('https://api.myai.com/v1/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model.replace(this.prefix, ''),
        messages: options.messages,
        temperature: options.temperature,
        max_tokens: options.maxTokens,
      }),
    });
    
    const data = await response.json();
    
    return {
      content: data.content,
      model: options.model,
      provider: this.name,
      finishReason: data.finish_reason,
      usage: {
        promptTokens: data.usage.input_tokens,
        completionTokens: data.usage.output_tokens,
      },
      totalTokens: data.usage.total_tokens,
    };
  }
  
  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch('https://api.myai.com/health', {
        headers: { 'Authorization': `Bearer ${this.apiKey}` },
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
```

### 2. Registrar no Router

```typescript
// src/core/ai/router.ts
import { MyAIProvider } from './providers/myai';

const DEFAULT_PROVIDERS: AIProvider[] = [
  new OllamaProvider(),
  new GroqProvider(),
  new OpenAIProvider(),
  new AnthropicProvider(),
  new MyAIProvider(), // ← Adicione aqui
];
```

### 3. Exportar

```typescript
// src/core/ai/index.ts
export { MyAIProvider } from './providers/myai';
```

### 4. Usar

```typescript
// Agora está disponível automaticamente!
const result = await ai.complete({
  model: 'myai:model-1',
  messages: [{ role: 'user', content: 'Hello!' }],
});
```

**Pronto!** O sistema detecta automaticamente pelo prefixo `myai:`.

## 📊 Métricas e Observabilidade

### Métricas Automáticas

```typescript
import { ai } from '@/core/ai';

// Todas as chamadas são automaticamente rastreadas
const metrics = ai.getMetrics('openai');

console.log(metrics);
// {
//   calls: 150,
//   success: 148,
//   errors: 2,
//   avgLatencyMs: 1250,
//   totalTokens: 45000,
//   cacheHits: 12,
//   hitRate: 0.08
// }
```

### Cache Stats

```typescript
const cacheStats = ai.cache.stats();

console.log(cacheStats);
// {
//   size: 245,
//   hits: 38,
//   misses: 207,
//   hitRate: 0.155,
//   evictions: 12
// }
```

### Rate Limit Status

```typescript
import { providerRateLimiter } from '@/core/ai/provider-rate-limit';

const usage = providerRateLimiter.getUsage('openai');

console.log(usage);
// {
//   requestsLastMinute: 45,
//   requestsLastDay: 2340,
//   tokensLastMinute: 8500,
//   tokensLastDay: 125000,
//   limits: { requestsPerMinute: 3500, ... }
// }
```

## 🎯 Casos de Uso

### 1. Code Generation

```typescript
const rec = smartModelRouter.autoSelect(
  "Create a TypeScript interface for a REST API with CRUD operations"
);

// rec.model = "openai:gpt-4-turbo" (melhor para código)

const code = await ai.complete({
  model: rec.model,
  messages: [{ role: 'user', content: '...' }],
});
```

### 2. Resumo de Texto

```typescript
const rec = smartModelRouter.autoSelect(
  "Summarize this article in 3 sentences",
  { priority: 'speed' }
);

// rec.model = "groq:llama-3.3-70b-versatile" (rápido)
```

### 3. Análise Criativa

```typescript
const rec = smartModelRouter.autoSelect(
  "Write a creative story about AI",
  { priority: 'quality' }
);

// rec.model = "anthropic:claude-3-5-sonnet" (melhor criatividade)
```

### 4. Batch Processing com Cost Control

```typescript
import { aiCostTracker } from '@/core/ai/cost-tracker';

const BUDGET_LIMIT = 5.0; // $5

for (const task of tasks) {
  const currentCost = aiCostTracker.getUserTotalCost(userId);
  
  if (currentCost >= BUDGET_LIMIT) {
    console.log('Budget limit reached!');
    break;
  }
  
  // Usa modelo mais barato
  const result = await ai.complete({
    model: 'ollama:gemma3:4b', // Grátis
    messages: [{ role: 'user', content: task }],
  });
  
  // Custo é registrado automaticamente
}
```

## 🔐 Segurança

O sistema inclui:

- **Input Guard**: Bloqueia prompts maliciosos
- **Output Guard**: Filtra respostas inadequadas
- **Rate Limiting**: Previne abuso
- **Cost Tracking**: Evita gastos excessivos
- **Audit Logs**: Todas as chamadas são logadas

```typescript
// Configurado automaticamente em /api/ai/chat-v2
const guardResult = guardInput(messages);
if (!guardResult.ok) {
  return { error: 'Blocked by safety filter' };
}
```

## 📈 Performance

### Latência por Provider

| Provider | Avg Latency | P95 Latency |
|----------|-------------|-------------|
| Groq | 500ms | 1s |
| Ollama (local) | 2s | 5s |
| OpenAI | 2s | 4s |
| Anthropic | 3s | 6s |

### Cache Hit Rate

Com cache ativo, respostas idênticas retornam em **< 10ms**.

```typescript
// Primeira chamada: 2s
const r1 = await ai.complete({ model: 'openai:gpt-4', messages });

// Segunda chamada (mesmo prompt): < 10ms (cache hit)
const r2 = await ai.complete({ model: 'openai:gpt-4', messages });
```

## 🐛 Debugging

### Logs Detalhados

```typescript
// Todas as chamadas são logadas automaticamente
// Ver em: llm_calls table

const logs = await query(`
  SELECT * FROM llm_calls 
  WHERE user_id = $1 
  ORDER BY created_at DESC 
  LIMIT 10
`, [userId]);
```

### Health Check

```bash
curl http://localhost:3000/api/ai/health

# Response:
{
  "status": "healthy",
  "providers": {
    "ollama": true,
    "groq": true,
    "openai": true,
    "anthropic": false  ← API key não configurada
  }
}
```

## 📝 License

MIT

## 🤝 Contribuindo

1. Fork o projeto
2. Crie provider em `src/core/ai/providers/`
3. Registre no router
4. Teste
5. Pull request

---

**Desenvolvido com ❤️ por AvilaOps**
