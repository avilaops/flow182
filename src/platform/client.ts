import 'server-only';
import type { PlatformClient } from './types';
import { DirectBackend } from './backends/direct';

let _client: PlatformClient | null = null;

/**
 * Retorna o cliente da Platform (singleton).
 *
 * Hoje sempre devolve o `DirectBackend` (chama Ollama/Groq direto).
 * No futuro, quando `FLOW182_PLATFORM_URL` apontar para a Platform real,
 * este factory passará a devolver um `HttpBackend` — sem que nenhum
 * call-site do produto precise mudar.
 */
export function getPlatform(): PlatformClient {
  if (_client) return _client;

  const url = process.env.FLOW182_PLATFORM_URL;
  if (url && process.env.NODE_ENV !== 'production') {
    console.warn(
      '[platform] FLOW182_PLATFORM_URL is set but HttpBackend is not implemented yet; using DirectBackend.',
    );
  }

  _client = new DirectBackend();
  return _client;
}

/** Reseta o cliente (útil em testes). */
export function __resetPlatformClientForTests(): void {
  _client = null;
}
