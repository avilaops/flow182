import { beforeEach, describe, expect, it } from 'vitest';

import type { AuditEvent } from '@/core/ai/security';
import { _resetStats, aiStatsAuditSink, getAiStats } from './stats';

function gatewaySend(overrides: Partial<AuditEvent> = {}): AuditEvent {
  return {
    kind: 'ai.gateway.send',
    ts: new Date().toISOString(),
    app: 'flow182',
    mode: 'ask',
    userId: 'u1',
    provider: 'ollama',
    model: 'gemma',
    latencyMs: 100,
    ok: true,
    ...overrides,
  } as AuditEvent;
}

beforeEach(() => {
  _resetStats();
});

describe('aiStatsAuditSink + getAiStats', () => {
  it('ignora eventos que não são ai.gateway.send', () => {
    aiStatsAuditSink({
      kind: 'ai.context.built',
      ts: new Date().toISOString(),
      app: 'a',
      mode: 'ask',
    } as AuditEvent);
    expect(getAiStats().totalRequests).toBe(0);
  });

  it('agrega contadores e latência média', () => {
    aiStatsAuditSink(gatewaySend({ latencyMs: 100 }));
    aiStatsAuditSink(gatewaySend({ latencyMs: 200 }));
    aiStatsAuditSink(gatewaySend({ latencyMs: 300 }));
    const s = getAiStats();
    expect(s.totalRequests).toBe(3);
    expect(s.totalErrors).toBe(0);
    expect(s.avgLatencyMs).toBe(200);
    expect(s.p50LatencyMs).toBe(200);
    expect(s.p95LatencyMs).toBe(300);
  });

  it('contabiliza erros e mantém histórico recente', () => {
    aiStatsAuditSink(gatewaySend({ ok: true }));
    aiStatsAuditSink(gatewaySend({ ok: false, error: 'boom', provider: 'groq' }));
    const s = getAiStats();
    expect(s.totalRequests).toBe(2);
    expect(s.totalErrors).toBe(1);
    expect(s.errorRate).toBe(50);
    expect(s.recentErrors).toHaveLength(1);
    expect(s.recentErrors[0].error).toBe('boom');
    expect(s.recentErrors[0].provider).toBe('groq');
  });

  it('quebra por provider/mode/app', () => {
    aiStatsAuditSink(gatewaySend({ provider: 'ollama', mode: 'ask', app: 'flow182' }));
    aiStatsAuditSink(gatewaySend({ provider: 'ollama', mode: 'edit', app: 'flow182' }));
    aiStatsAuditSink(gatewaySend({ provider: 'groq', mode: 'ask', app: 'platform' }));
    const s = getAiStats();
    expect(s.perProvider.ollama.count).toBe(2);
    expect(s.perProvider.groq.count).toBe(1);
    expect(s.perMode.ask).toBe(2);
    expect(s.perMode.edit).toBe(1);
    expect(s.perApp.flow182).toBe(2);
    expect(s.perApp.platform).toBe(1);
  });
});
