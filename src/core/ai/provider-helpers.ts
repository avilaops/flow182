/**
 * Provider Helpers - Utilitários para facilitar implementação de providers
 */

import type { AIModelInfo, AICompletionResult, AICompletionOptions } from './provider';

/**
 * Cria pricing info com ambos os formatos (input/output e inputPerMillion/outputPerMillion)
 */
export function createPricing(inputPerMillion: number, outputPerMillion: number) {
  return {
    input: inputPerMillion,
    output: outputPerMillion,
    inputPerMillion,
    outputPerMillion,
  };
}

/**
 * Cria model info com campos obrigatórios e opcionais
 */
export function createModelInfo(params: {
  id: string;
  name: string;
  provider: string;
  contextWindow: number;
  maxTokens?: number;
  maxOutputTokens?: number;
  inputPerMillion?: number;
  outputPerMillion?: number;
  features?: string[];
}): AIModelInfo {
  return {
    id: params.id,
    name: params.name,
    provider: params.provider,
    contextWindow: params.contextWindow,
    maxTokens: params.maxTokens || params.maxOutputTokens || params.contextWindow,
    maxOutputTokens: params.maxOutputTokens,
    pricing: params.inputPerMillion !== undefined && params.outputPerMillion !== undefined
      ? createPricing(params.inputPerMillion, params.outputPerMillion)
      : undefined,
    features: params.features,
  };
}

/**
 * Cria completion result com campos obrigatórios
 */
export function createCompletionResult(params: {
  content: string;
  model: string;
  provider: string;
  finishReason?: 'stop' | 'length' | 'error';
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  metadata?: Record<string, any>;
}): AICompletionResult {
  const { promptTokens = 0, completionTokens = 0 } = params;
  const totalTokens = params.totalTokens || promptTokens + completionTokens;

  return {
    content: params.content,
    model: params.model,
    provider: params.provider,
    totalTokens,
    finishReason: params.finishReason || 'stop',
    usage: {
      promptTokens,
      completionTokens,
      totalTokens,
    },
    metadata: params.metadata,
  };
}

/**
 * Calcula total de tokens a partir de prompt e completion
 */
export function calculateTotalTokens(promptTokens: number, completionTokens: number): number {
  return promptTokens + completionTokens;
}

/**
 * Extrai modelo sem prefixo (ex: "openai:gpt-4" → "gpt-4")
 */
export function stripPrefix(model: string, prefix: string): string {
  return model.startsWith(prefix) ? model.slice(prefix.length) : model;
}

/**
 * Valida se um modelo está no formato correto (provider:model)
 */
export function isValidModelFormat(model: string): boolean {
  return model.includes(':') && model.split(':').length === 2;
}

/**
 * Extrai provider de um model ID (ex: "openai:gpt-4" → "openai")
 */
export function extractProvider(model: string): string | null {
  if (!isValidModelFormat(model)) return null;
  return model.split(':')[0];
}

/**
 * Extrai model name de um model ID (ex: "openai:gpt-4" → "gpt-4")
 */
export function extractModelName(model: string): string | null {
  if (!isValidModelFormat(model)) return null;
  return model.split(':')[1];
}
