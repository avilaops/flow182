/**
 * AI Registry — catálogo plugável de providers.
 *
 * Conforme `docs/AI/CAMADAS.md §4`:
 *   - Mantém `providerName → AIProvider`.
 *   - Permite registrar/desregistrar em runtime ou config.
 *   - NÃO decide qual usar (Router decide).
 *   - NÃO mantém estado de request.
 */

import type { AIProvider } from './types';

const providers = new Map<string, AIProvider>();

export function registerProvider(provider: AIProvider): void {
  if (!provider?.name) {
    throw new Error('[ai/registry] provider must have a name');
  }
  providers.set(provider.name, provider);
}

export function unregisterProvider(name: string): void {
  providers.delete(name);
}

export function getProvider(name: string): AIProvider {
  const p = providers.get(name);
  if (!p) {
    throw new Error(
      `[ai/registry] unknown provider "${name}". Registered: ${[...providers.keys()].join(', ') || '(none)'}`
    );
  }
  return p;
}

export function hasProvider(name: string): boolean {
  return providers.has(name);
}

export function listProviders(): string[] {
  return [...providers.keys()];
}

/** Limpa o registry. Uso: testes. NÃO usar em runtime de produção. */
export function _resetRegistry(): void {
  providers.clear();
}
