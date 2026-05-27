/**
 * AI Operating Layer — entry point público.
 *
 * Apps importam apenas `@/core/ai/layer`:
 *   import { aiGateway } from '@/core/ai/layer';
 *   const r = await aiGateway.send({ app: 'platform', mode: 'ask', messages: [...] });
 *
 * Tipos públicos exportados para uso em rotas/services.
 */

export { aiGateway } from './gateway';
export { bootstrapProviders } from './bootstrap';
export type {
  AIMode,
  AIRequest,
  AIResponse,
  AIAttempt,
  AIMessage,
  AIRole,
  AIStreamChunk,
  AIProvider,
  ProviderRequest,
  ProviderResponse,
} from './types';
