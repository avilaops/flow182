/**
 * Providers Overview
 * 
 * Sistema extensível com 9 providers built-in.
 * Adicionar novos providers é simples e não requer configuração manual.
 */

// ===========================================================================
// PROVIDERS DISPONÍVEIS (9)
// ===========================================================================

// 1. OLLAMA (Local/Cloud)
// - Grátis, privado, local
// - Modelos: gemma3:4b, llama3.2, mistral, etc
// - Uso: ollama:gemma3:4b
// Env: OLLAMA_BASE_URL, OLLAMA_API_KEY

// 2. GROQ (Cloud - Free Tier)
// - Ultra-rápido (500ms latência)
// - Free: 30 RPM, 6K TPM
// - Modelos: llama-3.3-70b-versatile, mixtral-8x7b
// - Uso: groq:llama-3.3-70b-versatile
// Env: GROQ_API_KEY

// 3. OPENAI (Commercial)
// - GPT-4, GPT-3.5 Turbo, GPT-4o
// - Pricing: $0.01-0.03 / 1K tokens
// - Uso: openai:gpt-4-turbo
// Env: OPENAI_API_KEY

// 4. ANTHROPIC (Commercial)
// - Claude 3.5 Sonnet, Opus, Haiku
// - Melhor para reasoning
// - Uso: anthropic:claude-3-5-sonnet-20241022
// Env: ANTHROPIC_API_KEY

// 5. MISTRAL (European)
// - Mistral Large, Medium, Small
// - Multilingual (FR, ES, DE)
// - Uso: mistral:mistral-large-latest
// Env: MISTRAL_API_KEY

// 6. COHERE (Enterprise)
// - Command R+, Command R
// - Enterprise features
// - Uso: cohere:command-r-plus
// Env: COHERE_API_KEY

// 7. PERPLEXITY (Search)
// - Web search integrado
// - Citations automáticas
// - Modelos: sonar-pro, sonar-reasoning
// - Uso: perplexity:sonar-pro
// Env: PERPLEXITY_API_KEY

// 8. TOGETHER (Open Models)
// - Llama 3.1 405B/70B/8B
// - Mixtral, Qwen, DeepSeek
// - Uso: together:meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo
// Env: TOGETHER_API_KEY

// 9. REPLICATE (Marketplace)
// - Modelos especializados
// - Mais lento (cold starts)
// - Uso: replicate:meta/llama-2-70b-chat
// Env: REPLICATE_API_TOKEN

// ===========================================================================
// COMO USAR
// ===========================================================================

import { ai } from '@/core/ai';

// 1. SIMPLES - Usa provider padrão (Ollama)
const result = await ai.complete({
  messages: [{ role: 'user', content: 'Hello!' }],
});

// 2. ESPECÍFICO - Escolhe provider via prefix
const result2 = await ai.complete({
  model: 'groq:llama-3.3-70b-versatile',
  messages: [{ role: 'user', content: 'Hello!' }],
});

// 3. AUTO-SELECT - Sistema escolhe melhor modelo
import { smartModelRouter } from '@/core/ai/smart-router';

const rec = smartModelRouter.autoSelect('Generate TypeScript code');
// → { model: "openai:gpt-4-turbo", reason: "Best for code", ... }

const result3 = await ai.complete({
  model: rec.model,
  messages: [{ role: 'user', content: 'Generate code...' }],
});

// 4. FALLBACK - Se falhar, tenta próximo provider automaticamente
// Configure: AI_FALLBACK_PROVIDERS=groq,openai,ollama

// 5. STREAMING
const stream = await ai.stream({
  model: 'anthropic:claude-3-5-sonnet-20241022',
  messages: [{ role: 'user', content: 'Write a story' }],
});

// 6. LISTAR TODOS OS MODELOS
const models = await ai.listModels();
// → ['ollama:gemma3:4b', 'groq:llama-3.3-70b-versatile', ...]

// 7. HEALTH CHECK
const health = await ai.healthCheck();
// → { ollama: true, groq: true, openai: false, ... }

// ===========================================================================
// PLUGIN SYSTEM - ADICIONAR CUSTOM PROVIDER
// ===========================================================================

// 1. Criar arquivo: src/core/ai/providers/mycustom.ts
import type { AIProvider } from '../provider';

export class MyCustomProvider implements AIProvider {
  readonly name = 'mycustom';
  readonly prefix = 'mycustom:';

  supportsModel(model: string): boolean {
    return model.startsWith(this.prefix);
  }

  async listModels() { /* ... */ }
  async complete(options) { /* ... */ }
  async *stream(options) { /* ... */ }
  async healthCheck() { /* ... */ }
}

// 2. Adicionar ao router: src/core/ai/router.ts
import { MyCustomProvider } from './providers/mycustom';

const DEFAULT_PROVIDERS: AIProvider[] = [
  new OllamaProvider(),
  new GroqProvider(),
  // ... outros ...
  new MyCustomProvider(), // ← Adicione aqui
];

// 3. Pronto! Sistema detecta automaticamente
await ai.complete({
  model: 'mycustom:model-name',
  messages: [...],
});

// ===========================================================================
// CONFIGURAÇÃO AVANÇADA
// ===========================================================================

// Via JSON (ai-providers.json)
{
  "openai": {
    "enabled": true,
    "priority": 80,
    "rateLimit": {
      "requestsPerMinute": 3500,
      "tokensPerMinute": 90000
    },
    "fallback": ["groq", "ollama"]
  }
}

// Via Registry API
import { providerRegistry } from '@/core/ai/provider-registry';

providerRegistry.setEnabled('openai', true);
providerRegistry.setPriority('groq', 100);
providerRegistry.addTags('ollama', ['local', 'free']);

// Via CLI
// npm run ai-providers list
// npm run ai-providers enable openai
// npm run ai-providers priority groq 100

// Via REST API
// GET  /api/ai/providers
// POST /api/ai/providers { action: 'enable', provider: 'openai' }

// ===========================================================================
// MÉTRICAS E CUSTOS
// ===========================================================================

import { aiCostTracker } from '@/core/ai/cost-tracker';
import { aiMetrics } from '@/core/ai/metrics';

// Custo total do usuário
const cost = aiCostTracker.getUserTotalCost(userId);
// → 0.0045 ($0.0045 total)

// Estatísticas
const stats = aiCostTracker.getStats();
// → { byProvider: { openai: 1.25, groq: 0, ... }, totalCost: 1.25 }

// Métricas do provider
const metrics = aiMetrics.getProviderStats('openai');
// → { requests: 150, errors: 2, avgLatency: 2050, ... }

// ===========================================================================
// RATE LIMITING
// ===========================================================================

import { providerRateLimiter } from '@/core/ai/provider-rate-limit';

// Verifica se pode fazer request
const canRequest = providerRateLimiter.canMakeRequest(
  'openai',
  'gpt-4-turbo',
  1500, // tokens
);

if (canRequest) {
  // Faz request
  await ai.complete({ model: 'openai:gpt-4-turbo', ... });
}

// Tempo de espera se excedeu limite
const waitTime = providerRateLimiter.getWaitTime('openai');
// → 35000 (35 segundos até resetar)

// ===========================================================================
// COMPARAÇÃO DE MODELOS
// ===========================================================================

import { modelComparison } from '@/core/model-comparison';

// Compara 3 modelos automaticamente
const report = await modelComparison.compareRecommended(
  'Write a creative story',
  3,
);

console.log('Fastest:', report.winner.fastest);
console.log('Cheapest:', report.winner.cheapest);
console.log('Best quality:', report.winner.longestResponse);

// ===========================================================================
// RESUMO
// ===========================================================================

// ✅ 9 providers prontos (Ollama, Groq, OpenAI, Anthropic, Mistral, Cohere, Perplexity, Together, Replicate)
// ✅ Auto-detection via prefix (ollama:, groq:, openai:, ...)
// ✅ Smart routing (escolhe melhor modelo automaticamente)
// ✅ Fallback automático (se um falha, tenta próximo)
// ✅ Cost tracking (sabe quanto está gastando)
// ✅ Rate limiting (respeita limites de API)
// ✅ Cache em 2 camadas (memory + DB)
// ✅ Métricas completas
// ✅ Plugin system (fácil adicionar novos)
// ✅ REST API + CLI + UI Dashboard
// ✅ ZERO configuração manual para novos modelos!
