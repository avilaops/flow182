/**
 * Bootstrap do Registry — registra providers ativos no boot.
 *
 * Idempotente: pode ser chamado múltiplas vezes (Gateway chama no import).
 * Adicionar OpenAI/Anthropic/etc. = registrar aqui. Zero impacto em apps,
 * Router ou call sites.
 */

import { hasProvider, registerProvider } from './registry';
import { ollamaProvider } from './providers/ollama-provider';
import { groqProvider } from './providers/groq-provider';

let bootstrapped = false;

export function bootstrapProviders(): void {
  if (bootstrapped) return;
  if (!hasProvider('ollama')) registerProvider(ollamaProvider);
  if (!hasProvider('groq')) registerProvider(groqProvider);
  bootstrapped = true;
}
