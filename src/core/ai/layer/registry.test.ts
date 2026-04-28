import { describe, it, expect, beforeEach } from 'vitest';

import {
  registerProvider,
  unregisterProvider,
  getProvider,
  hasProvider,
  listProviders,
  _resetRegistry,
} from './registry';
import type { AIProvider } from './types';

function fakeProvider(name: string): AIProvider {
  return {
    name,
    async healthcheck() {
      return { ok: true };
    },
    async chat() {
      return { content: `hello from ${name}`, tokens: 1, model: 'fake' };
    },
  };
}

describe('ai/layer/registry', () => {
  beforeEach(() => {
    _resetRegistry();
  });

  it('registers and resolves a provider', () => {
    registerProvider(fakeProvider('ollama'));
    expect(hasProvider('ollama')).toBe(true);
    expect(getProvider('ollama').name).toBe('ollama');
  });

  it('lists all registered providers', () => {
    registerProvider(fakeProvider('ollama'));
    registerProvider(fakeProvider('groq'));
    expect(listProviders().sort()).toEqual(['groq', 'ollama']);
  });

  it('throws on unknown provider with helpful message', () => {
    registerProvider(fakeProvider('ollama'));
    expect(() => getProvider('openai')).toThrowError(/unknown provider "openai"/);
    expect(() => getProvider('openai')).toThrowError(/Registered: ollama/);
  });

  it('rejects provider without name', () => {
    expect(() => registerProvider({} as AIProvider)).toThrowError(/must have a name/);
  });

  it('unregisters a provider', () => {
    registerProvider(fakeProvider('ollama'));
    unregisterProvider('ollama');
    expect(hasProvider('ollama')).toBe(false);
  });

  it('overwrites when registering same name twice', () => {
    registerProvider(fakeProvider('ollama'));
    const replacement: AIProvider = {
      ...fakeProvider('ollama'),
      async chat() {
        return { content: 'replaced', tokens: 0, model: 'fake' };
      },
    };
    registerProvider(replacement);
    expect(listProviders()).toHaveLength(1);
  });
});
