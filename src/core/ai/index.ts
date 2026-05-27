/**
 * AI Core - Sistema unificado de AI Providers
 * 
 * ## Uso Básico
 * 
 * ```typescript
 * import { ai } from '@/core/ai';
 * 
 * // Listar modelos
 * const models = await ai.listModels();
 * 
 * // Fazer completion
 * const result = await ai.complete({
 *   model: 'ollama:gemma3:4b',
 *   messages: [{ role: 'user', content: 'Hello!' }],
 * });
 * 
 * // Streaming
 * const stream = await ai.stream({
 *   model: 'groq:llama-3.3-70b-versatile',
 *   messages: [{ role: 'user', content: 'Tell me a story' }],
 * });
 * 
 * // Health check
 * const health = await ai.healthCheck();
 * 
 * // Métricas
 * const metrics = await ai.getMetrics();
 * ```
 * 
 * ## Fallback Automático
 * 
 * Configure no .env:
 * ```
 * AI_FALLBACK_PROVIDERS=groq,openai
 * ```
 * 
 * O sistema tentará Ollama primeiro, depois Groq, depois OpenAI automaticamente.
 * 
 * ## Adicionar Novo Provider
 * 
 * 1. Criar classe que implementa `AIProvider`:
 * 
 * ```typescript
 * export class OpenAIProvider implements AIProvider {
 *   readonly name = 'openai';
 *   readonly prefix = 'openai:';
 *   
 *   supportsModel(id: string) { return id.startsWith(this.prefix); }
 *   async listModels() { ... }
 *   async complete(options) { ... }
 * }
 * ```
 * 
 * 2. Adicionar ao router em `src/core/ai/router.ts`:
 * 
 * ```typescript
 * const DEFAULT_PROVIDERS = [
 *   new OllamaProvider(),
 *   new GroqProvider(),
 *   new OpenAIProvider(), // <-- adicione aqui
 * ];
 * ```
 * 
 * Pronto! O sistema detecta automaticamente pelo prefixo (`openai:gpt-4`).
 */

export * from './provider';
export * from './provider-helpers';
export * from './router';
export * from './fallback';
export * from './metrics';
export * from './memory-cache';
export * from './prompt-templates';
export * from './provider-registry';
export * from './provider-config';
export * from './plugin-loader';
export { OllamaProvider } from './providers/ollama';
export { GroqProvider } from './providers/groq';
export { OpenAIProvider } from './providers/openai';
export { AnthropicProvider } from './providers/anthropic';
export { MistralProvider } from './providers/mistral';
export { CohereProvider } from './providers/cohere';
export { PerplexityProvider } from './providers/perplexity';
export { TogetherProvider } from './providers/together';
export { ReplicateProvider } from './providers/replicate';

import { aiRouter } from './router';
import { memoryCache } from './memory-cache';
import { promptTemplates } from './prompt-templates';

/**
 * Namespace conveniente para usar AI em qualquer lugar
 */
export const ai = {
  // Core AI
  complete: aiRouter.complete.bind(aiRouter),
  stream: aiRouter.stream.bind(aiRouter),
  listModels: aiRouter.listAllModels.bind(aiRouter),
  healthCheck: aiRouter.healthCheckAll.bind(aiRouter),
  getProviders: aiRouter.getProviders.bind(aiRouter),
  getMetrics: aiRouter.getMetrics.bind(aiRouter),

  // Cache
  cache: {
    get: memoryCache.get.bind(memoryCache),
    set: memoryCache.set.bind(memoryCache),
    clear: memoryCache.clear.bind(memoryCache),
    stats: memoryCache.getStats.bind(memoryCache),
  },

  // Prompt Templates
  prompts: {
    list: promptTemplates.list.bind(promptTemplates),
    get: promptTemplates.get.bind(promptTemplates),
    render: promptTemplates.render.bind(promptTemplates),
    search: promptTemplates.search.bind(promptTemplates),
  },
};

/**
 * Modelo padrão do sistema
 */
export const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'ollama:gemma3:4b';
export const DEFAULT_MODEL_ID = DEFAULT_MODEL.startsWith('ollama:')
  ? DEFAULT_MODEL
  : `ollama:${DEFAULT_MODEL}`;
