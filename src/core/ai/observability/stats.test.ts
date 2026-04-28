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

  it('agrega tokens e custo total + por provider', () => {
    aiStatsAuditSink(gatewaySend({ provider: 'ollama', tokens: 500, costUsd: 0 }));
    aiStatsAuditSink(gatewaySend({ provider: 'groq', tokens: 1000, costUsd: 0.06 }));
    aiStatsAuditSink(gatewaySend({ provider: 'groq', tokens: 2000, costUsd: 0.12 }));
    const s = getAiStats();
    expect(s.totalTokens).toBe(3500);
    expect(s.totalCostUsd).toBeCloseTo(0.18, 4);
    expect(s.avgTokens).toBeCloseTo(Math.round(3500 / 3));
    expect(s.perProvider.groq.tokens).toBe(3000);
    expect(s.perProvider.groq.costUsd).toBeCloseTo(0.18, 4);
    expect(s.perProvider.ollama.tokens).toBe(500);
    expect(s.perProvider.ollama.costUsd).toBe(0);
  });
});
