import { describe, it, expect, beforeEach } from 'vitest';

import { emitAuditEvent, setAuditSink, _resetAuditSink, type AuditEvent } from './audit';

describe('security/audit', () => {
  let captured: AuditEvent[] = [];

  beforeEach(() => {
    captured = [];
    setAuditSink((e) => captured.push(e));
    return () => _resetAuditSink();
  });

  it('emit popula ts ISO', () => {
    emitAuditEvent({
      kind: 'ai.context.built',
      app: 'flow182',
      userId: 'u1',
      mode: 'ask',
      scopes: ['public'],
      tools: [],
      ragHits: 0,
      ok: true,
    });
    expect(captured).toHaveLength(1);
    expect(captured[0].ts).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('redacta PII na query', () => {
    emitAuditEvent({
      kind: 'ai.context.built',
      app: 'flow182',
      userId: 'u1',
      mode: 'ask',
      scopes: ['public'],
      tools: [],
      ragHits: 0,
      ok: true,
      query: 'meu email é foo@bar.com e cpf 123.456.789-00',
    });
    expect(captured[0].query).toMatch(/REDACTED:email/);
    expect(captured[0].query).toMatch(/REDACTED:cpf/);
  });

  it('preserva campos não-string', () => {
    emitAuditEvent({
      kind: 'ai.gateway.send',
      app: 'flow182',
      userId: 'u1',
      mode: 'agent',
      scopes: ['public', 'app:flow182'],
      tools: ['db.read'],
      ragHits: 3,
      latencyMs: 1200,
      provider: 'ollama',
      model: 'gemma4',
      ok: true,
    });
    const e = captured[0];
    expect(e.scopes).toEqual(['public', 'app:flow182']);
    expect(e.tools).toEqual(['db.read']);
    expect(e.ragHits).toBe(3);
    expect(e.latencyMs).toBe(1200);
    expect(e.provider).toBe('ollama');
  });

  it('sink que lança erro não quebra emissor', () => {
    setAuditSink(() => {
      throw new Error('sink broke');
    });
    expect(() =>
      emitAuditEvent({
        kind: 'ai.context.built',
        app: 'flow182',
        mode: 'ask',
        scopes: [],
        tools: [],
        ragHits: 0,
        ok: true,
      }),
    ).not.toThrow();
  });

  it('_resetAuditSink restaura default', () => {
    setAuditSink(() => {
      throw new Error('x');
    });
    _resetAuditSink();
    // Não captura mais — sink default usa console.info; só validar que não lança.
    expect(() =>
      emitAuditEvent({
        kind: 'ai.context.built',
        app: 'flow182',
        mode: 'ask',
        scopes: [],
        tools: [],
        ragHits: 0,
        ok: true,
      }),
    ).not.toThrow();
  });
});
