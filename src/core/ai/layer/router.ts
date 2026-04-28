/**
 * AI Router — onde mora a inteligência.
 *
 * Conforme `docs/AI/CAMADAS.md §2` e `docs/AI/REGRAS.md §4`:
 *   - Decide provider, modelo, modo.
 *   - NÃO conhece dados do usuário além de `{app, userId, mode}`.
 *   - NÃO busca RAG, NÃO chama tool, NÃO autoriza.
 *
 * Fase A: política simples baseada em env + override. Fase 15 evolui para
 * scoring por custo/latência/capacidade + fallback automático.
 */

import type { AIRequest, AIMode } from './types';

export interface RouteDecision {
  provider: string;
  model: string;
}

/**
 * Provider primário lido **a cada chamada** — testes e hot-reload precisam
 * ver mudanças de `process.env.AI_PROVIDER` sem reimportar o módulo.
 */
function defaultProvider(): string {
  return process.env.AI_PROVIDER || 'ollama';
}

/**
 * Modelo padrão por provider. Configurável via env. Apps não veem isso.
 */
function defaultModelFor(provider: string): string {
  switch (provider) {
    case 'ollama':
      return process.env.OLLAMA_MODEL || 'gemma3:4b';
    case 'groq':
      return process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
    case 'openai':
      return process.env.OPENAI_MODEL || 'gpt-4o-mini';
    default:
      throw new Error(`[ai/router] no default model for provider "${provider}"`);
  }
}

/**
 * Decide provider+modelo para a request.
 *
 * Política Fase A:
 *   1. `req.override` ganha prioridade (debug/testes).
 *   2. Senão usa `AI_PROVIDER` env como primário.
 *   3. Modelo: env-default do provider (modelo é decidido aqui, não no app).
 *
 * Modo (`ask`/`edit`/`agent`) reservado para futuras políticas — Fase 15
 * pode mapear `mode → temperature/max_tokens/modelo distinto`.
 */
export function decide(req: AIRequest): RouteDecision {
  const provider = req.override?.provider || defaultProvider();
  const model = req.override?.model || defaultModelFor(provider);
  return { provider, model };
}

/**
 * Cadeia de fallback configurada por env `AI_FALLBACK_PROVIDERS`
 * (CSV: `groq,openai`). Lida a cada call para refletir mudanças de env.
 *
 * Conforme `docs/AI/CAMADAS.md §2` e `docs/AI/INFRA.md §6` (Fase 15):
 * Router declara a intenção; Gateway executa o retry.
 */
export function fallbackChain(): string[] {
  const raw = process.env.AI_FALLBACK_PROVIDERS || '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Resolve provider+modelo para um nome de provider específico
 * (usado pela cadeia de fallback no Gateway, sem reusar `req.override`).
 */
export function decideFor(provider: string): RouteDecision {
  return { provider, model: defaultModelFor(provider) };
}

/**
 * Parâmetros canônicos por modo.
 * Mantém ask leve, agent generoso. App pede `mode`, Router traduz.
 */
export function paramsForMode(mode: AIMode): { temperature: number; maxTokens: number } {
  switch (mode) {
    case 'ask':
      return { temperature: 0.4, maxTokens: 1024 };
    case 'edit':
      return { temperature: 0.5, maxTokens: 4096 };
    case 'agent':
      return { temperature: 0.6, maxTokens: 8192 };
  }
}
