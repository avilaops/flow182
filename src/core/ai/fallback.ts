/**
 * AI Fallback System - Retry automático com múltiplos providers
 * 
 * Permite configurar fallback entre providers (ex: Ollama -> Groq)
 * Com retry automático e exponential backoff
 */

import type { AIProvider, AICompletionOptions, AICompletionResult } from './provider';

export interface FallbackConfig {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
}

export interface FallbackResult extends AICompletionResult {
  attempts: number;
  failedProviders: string[];
  totalLatencyMs: number;
}

const DEFAULT_CONFIG: Required<FallbackConfig> = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
};

/**
 * Executa completion com fallback automático entre providers
 */
export async function completeWithFallback(
  primaryProvider: AIProvider,
  fallbackProviders: AIProvider[],
  options: AICompletionOptions,
  config: FallbackConfig = {},
): Promise<FallbackResult> {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const providers = [primaryProvider, ...fallbackProviders];
  const failedProviders: string[] = [];
  const startTime = Date.now();
  let attempts = 0;
  let lastError: Error | null = null;

  for (const provider of providers) {
    // Ajusta o modelo se necessário (adiciona prefixo do provider)
    let model = options.model;
    if (!provider.supportsModel(model)) {
      // Tenta usar o modelo sem prefixo
      const modelWithoutPrefix = model.replace(/^[a-z]+:/, '');
      model = `${provider.prefix}${modelWithoutPrefix}`;
    }

    // Tenta com retry
    for (let attempt = 0; attempt < cfg.maxAttempts; attempt++) {
      attempts++;

      try {
        const result = await provider.complete({
          ...options,
          model,
        });

        return {
          ...result,
          attempts,
          failedProviders,
          totalLatencyMs: Date.now() - startTime,
        };
      } catch (err: any) {
        lastError = err;
        console.warn(
          `[AI Fallback] ${provider.name} attempt ${attempt + 1}/${cfg.maxAttempts} failed:`,
          err.message,
        );

        // Se não for último attempt, espera com exponential backoff
        if (attempt < cfg.maxAttempts - 1) {
          const delay = Math.min(
            cfg.initialDelayMs * Math.pow(cfg.backoffMultiplier, attempt),
            cfg.maxDelayMs,
          );
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    // Provider falhou após todos os attempts
    failedProviders.push(provider.name);
  }

  // Todos os providers falharam
  throw new Error(
    `All AI providers failed after ${attempts} attempts. Last error: ${lastError?.message}. Failed providers: ${failedProviders.join(', ')}`,
  );
}

/**
 * Streaming com fallback
 */
export async function streamWithFallback(
  primaryProvider: AIProvider,
  fallbackProviders: AIProvider[],
  options: AICompletionOptions,
): Promise<{ stream: ReadableStream<Uint8Array>; provider: string }> {
  const providers = [primaryProvider, ...fallbackProviders];

  for (const provider of providers) {
    if (!provider.stream) {
      continue; // Skip providers sem streaming
    }

    let model = options.model;
    if (!provider.supportsModel(model)) {
      const modelWithoutPrefix = model.replace(/^[a-z]+:/, '');
      model = `${provider.prefix}${modelWithoutPrefix}`;
    }

    try {
      const stream = await provider.stream({
        ...options,
        model,
      });

      return { stream, provider: provider.name };
    } catch (err: any) {
      console.warn(`[AI Fallback Stream] ${provider.name} failed:`, err.message);
      continue;
    }
  }

  throw new Error('No AI provider available for streaming');
}
