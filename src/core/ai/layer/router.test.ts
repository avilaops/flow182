import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { decide, paramsForMode } from './router';
import type { AIRequest } from './types';

const ENV_KEYS = ['AI_PROVIDER', 'OLLAMA_MODEL', 'GROQ_MODEL', 'OPENAI_MODEL'];
let snapshot: Record<string, string | undefined> = {};

function clearEnv() {
  for (const k of ENV_KEYS) delete process.env[k];
}

describe('ai/layer/router', () => {
  beforeEach(() => {
    snapshot = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
    clearEnv();
  });

  afterEach(() => {
    clearEnv();
    for (const [k, v] of Object.entries(snapshot)) {
      if (v !== undefined) process.env[k] = v;
    }
  });

  it('default provider is ollama when AI_PROVIDER unset', () => {
    const req: AIRequest = { app: 'platform', mode: 'ask', messages: [] };
    expect(decide(req).provider).toBe('ollama');
  });

  it('honors AI_PROVIDER env', () => {
    process.env.AI_PROVIDER = 'groq';
    const req: AIRequest = { app: 'platform', mode: 'ask', messages: [] };
    expect(decide(req).provider).toBe('groq');
  });

  it('uses default model per provider', () => {
    process.env.AI_PROVIDER = 'groq';
    expect(decide({ app: 'a', mode: 'ask', messages: [] }).model).toBe('llama-3.1-8b-instant');
    process.env.AI_PROVIDER = 'ollama';
    expect(decide({ app: 'a', mode: 'ask', messages: [] }).model).toBe('gemma3:4b');
  });

  it('honors OLLAMA_MODEL env', () => {
    process.env.AI_PROVIDER = 'ollama';
    process.env.OLLAMA_MODEL = 'gemma4:31b-cloud';
    expect(decide({ app: 'a', mode: 'ask', messages: [] }).model).toBe('gemma4:31b-cloud');
  });

  it('override.provider beats env', () => {
    process.env.AI_PROVIDER = 'ollama';
    const req: AIRequest = {
      app: 'platform',
      mode: 'ask',
      messages: [],
      override: { provider: 'groq' },
    };
    expect(decide(req).provider).toBe('groq');
  });

  it('override.model beats default model', () => {
    process.env.AI_PROVIDER = 'ollama';
    const req: AIRequest = {
      app: 'platform',
      mode: 'ask',
      messages: [],
      override: { model: 'mistral:7b' },
    };
    expect(decide(req).model).toBe('mistral:7b');
  });

  it('throws on unknown provider in override', () => {
    expect(() =>
      decide({
        app: 'a',
        mode: 'ask',
        messages: [],
        override: { provider: 'no-such-provider' },
      })
    ).toThrowError(/no default model for provider "no-such-provider"/);
  });

  it('paramsForMode is monotonic (ask < edit < agent)', () => {
    const ask = paramsForMode('ask');
    const edit = paramsForMode('edit');
    const agent = paramsForMode('agent');
    expect(ask.maxTokens).toBeLessThan(edit.maxTokens);
    expect(edit.maxTokens).toBeLessThan(agent.maxTokens);
    expect(ask.temperature).toBeLessThan(agent.temperature);
  });
});
