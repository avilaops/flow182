import { describe, expect, it } from 'vitest';

import { costFor, estimateTokens } from './pricing';

describe('observability/pricing', () => {
  it('estimateTokens aproxima 4 chars por token', () => {
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('abcdefgh')).toBe(2);
    expect(estimateTokens('abcdefghi')).toBe(3); // ceil(9/4)
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens(undefined)).toBe(0);
    expect(estimateTokens(null)).toBe(0);
  });

  it('modelo local custa 0', () => {
    expect(costFor('ollama', 'gemma4:31b-cloud', 1000)).toBe(0);
  });

  it('Groq llama-3.1-8b cobra ~$0.06/M', () => {
    // 1.000.000 tokens * 0.00006 USD/1k = 0.06 USD
    expect(costFor('groq', 'llama-3.1-8b-instant', 1_000_000)).toBeCloseTo(0.06, 4);
    expect(costFor('groq', 'llama-3.1-8b-instant', 0)).toBe(0);
  });

  it('cai para default do provider quando o modelo não está na tabela', () => {
    expect(costFor('groq', 'modelo-desconhecido', 1000)).toBeGreaterThan(0);
    expect(costFor('ollama', 'qualquer', 1000)).toBe(0);
  });

  it('retorna 0 para tokens inválidos', () => {
    expect(costFor('groq', 'gpt-4o', null)).toBe(0);
    expect(costFor('groq', 'gpt-4o', undefined)).toBe(0);
    expect(costFor('groq', 'gpt-4o', -10)).toBe(0);
  });

  it('provider/model ausentes não estouram', () => {
    expect(costFor(undefined, undefined, 1000)).toBe(0);
  });
});
