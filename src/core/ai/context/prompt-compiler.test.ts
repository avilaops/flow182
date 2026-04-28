import { describe, it, expect } from 'vitest';

import {
  compileSystemPrompt,
  compileFullSystemMessage,
  renderRagChunks,
  renderToolList,
  renderMemory,
} from './prompt-compiler';
import type { BuiltContext, MemoryEntry, RagChunk, ToolSpec } from './types';

describe('context/prompt-compiler', () => {
  it('persona conhecida (flow182) inclui marca', () => {
    const s = compileSystemPrompt('flow182', 'ask');
    expect(s).toMatch(/Flow182/);
    expect(s).toMatch(/PT-BR/);
  });

  it('persona desconhecida usa fallback genérico', () => {
    const s = compileSystemPrompt('app-novo', 'ask');
    expect(s).toMatch(/app-novo/);
  });

  it('mode rules variam por modo', () => {
    expect(compileSystemPrompt('flow182', 'ask')).toMatch(/ASK/);
    expect(compileSystemPrompt('flow182', 'edit')).toMatch(/EDIT/);
    expect(compileSystemPrompt('flow182', 'agent')).toMatch(/AGENT/);
  });

  it('renderRagChunks vazio → string vazia', () => {
    expect(renderRagChunks([])).toBe('');
  });

  it('renderRagChunks formata header + score', () => {
    const chunks: RagChunk[] = [
      { id: 'a', scope: 'public', source: 'docs/a.md', content: 'foo', score: 0.42 },
    ];
    const out = renderRagChunks(chunks);
    expect(out).toMatch(/Contexto recuperado/);
    expect(out).toMatch(/score=0\.42/);
    expect(out).toMatch(/foo/);
  });

  it('renderToolList vazio → string vazia', () => {
    expect(renderToolList([])).toBe('');
  });

  it('renderToolList formata bullets', () => {
    const tools: ToolSpec[] = [{ name: 'db.read', description: 'Read row', parameters: {} }];
    expect(renderToolList(tools)).toMatch(/db\.read: Read row/);
  });

  it('renderMemory vazio → string vazia', () => {
    expect(renderMemory([])).toBe('');
  });

  it('renderMemory formata kind', () => {
    const m: MemoryEntry[] = [
      { id: '1', scope: 'user:u1', kind: 'fact', content: 'usa Next.js', createdAt: '2026-04-01' },
    ];
    expect(renderMemory(m)).toMatch(/\(fact\) usa Next\.js/);
  });

  it('compileFullSystemMessage omite blocos vazios', () => {
    const ctx: BuiltContext = {
      systemPrompt: 'persona',
      userPrompt: 'q',
      ragChunks: [],
      tools: [],
      memory: [],
      meta: { app: 'flow182', userId: 'u1', mode: 'ask', scopes: ['public'] },
    };
    expect(compileFullSystemMessage(ctx)).toBe('persona');
  });

  it('compileFullSystemMessage concatena na ordem persona → memory → rag → tools', () => {
    const ctx: BuiltContext = {
      systemPrompt: 'P',
      userPrompt: 'q',
      ragChunks: [{ id: '1', scope: 'public', source: 's', content: 'rag-content', score: 0.5 }],
      tools: [{ name: 't1', description: 'Tool 1', parameters: {} }],
      memory: [{ id: 'm1', scope: 'public', kind: 'fact', content: 'mem-content', createdAt: '2026' }],
      meta: { app: 'flow182', userId: 'u1', mode: 'ask', scopes: ['public'] },
    };
    const out = compileFullSystemMessage(ctx);
    const personaIdx = out.indexOf('P');
    const memIdx = out.indexOf('mem-content');
    const ragIdx = out.indexOf('rag-content');
    const toolIdx = out.indexOf('t1: Tool 1');
    expect(personaIdx).toBeLessThan(memIdx);
    expect(memIdx).toBeLessThan(ragIdx);
    expect(ragIdx).toBeLessThan(toolIdx);
  });
});
