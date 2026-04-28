import 'server-only';

import type { AuditEvent } from '@/core/ai/security';

/**
 * Stats agregadas in-memory das requisições AI.
 *
 * Mantém uma janela rolling de até `MAX_SAMPLES` eventos `ai.gateway.send`
 * recentes (mais antigos são descartados). Calcula contadores e percentis
 * sob demanda em `getAiStats()`.
 *
 * Estado é per-process. Para multi-instância: trocar por Redis ou stream
 * consumer real, mas o contrato externo da função `getAiStats()` fica igual.
 */

const MAX_SAMPLES = 1000;
const ERROR_HISTORY = 20;

type Sample = {
  ts: number;
  ok: boolean;
  latencyMs: number;
  provider: string;
  model: string;
  mode: string;
  app: string;
  error?: string;
  tokens: number;
  costUsd: number;
};

const samples: Sample[] = [];
const recentErrors: { ts: string; provider: string; error: string; app: string }[] = [];

/**
 * Sink de audit que alimenta o agregador.
 *
 * Filtra apenas `ai.gateway.send` (que tem latência + provider).
 * Ignora `ai.context.built` e demais.
 */
export function aiStatsAuditSink(event: AuditEvent): void {
  if (event.kind !== 'ai.gateway.send') return;
  const s: Sample = {
    ts: Date.parse(event.ts) || Date.now(),
    ok: event.ok,
    latencyMs: typeof event.latencyMs === 'number' ? event.latencyMs : 0,
    provider: event.provider ?? 'unknown',
    model: event.model ?? 'unknown',
    mode: event.mode,
    app: event.app,
    error: event.error,
    tokens: typeof event.tokens === 'number' ? event.tokens : 0,
    costUsd: typeof event.costUsd === 'number' ? event.costUsd : 0,
  };
  samples.push(s);
  if (samples.length > MAX_SAMPLES) samples.splice(0, samples.length - MAX_SAMPLES);
  if (!s.ok && s.error) {
    recentErrors.push({ ts: event.ts, provider: s.provider, error: s.error, app: s.app });
    if (recentErrors.length > ERROR_HISTORY) {
      recentErrors.splice(0, recentErrors.length - ERROR_HISTORY);
    }
  }
}

export type AiStats = {
  totalRequests: number;
  totalErrors: number;
  errorRate: number;
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  totalTokens: number;
  totalCostUsd: number;
  avgTokens: number;
  perProvider: Record<
    string,
    { count: number; errors: number; avgMs: number; tokens: number; costUsd: number }
  >;
  perMode: Record<string, number>;
  perApp: Record<string, number>;
  recentErrors: { ts: string; provider: string; error: string; app: string }[];
  windowSize: number;
  capacity: number;
};

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

/** Snapshot atual. Não muta `samples`. */
export function getAiStats(): AiStats {
  const total = samples.length;
  const errors = samples.filter((s) => !s.ok).length;
  const latencies = samples
    .map((s) => s.latencyMs)
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  const avg = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0;

  const perProvider: AiStats['perProvider'] = {};
  for (const s of samples) {
    const slot =
      perProvider[s.provider] ?? { count: 0, errors: 0, avgMs: 0, tokens: 0, costUsd: 0 };
    slot.count += 1;
    if (!s.ok) slot.errors += 1;
    slot.avgMs += s.latencyMs;
    slot.tokens += s.tokens;
    slot.costUsd += s.costUsd;
    perProvider[s.provider] = slot;
  }
  for (const k of Object.keys(perProvider)) {
    const p = perProvider[k];
    p.avgMs = p.count > 0 ? Math.round(p.avgMs / p.count) : 0;
    p.costUsd = Math.round(p.costUsd * 1_000_000) / 1_000_000;
  }

  const perMode: Record<string, number> = {};
  const perApp: Record<string, number> = {};
  let totalTokens = 0;
  let totalCostUsd = 0;
  for (const s of samples) {
    perMode[s.mode] = (perMode[s.mode] ?? 0) + 1;
    perApp[s.app] = (perApp[s.app] ?? 0) + 1;
    totalTokens += s.tokens;
    totalCostUsd += s.costUsd;
  }
  totalCostUsd = Math.round(totalCostUsd * 1_000_000) / 1_000_000;

  return {
    totalRequests: total,
    totalErrors: errors,
    errorRate: total > 0 ? Math.round((errors / total) * 10000) / 100 : 0,
    avgLatencyMs: avg,
    p50LatencyMs: percentile(latencies, 50),
    p95LatencyMs: percentile(latencies, 95),
    totalTokens,
    totalCostUsd,
    avgTokens: total > 0 ? Math.round(totalTokens / total) : 0,
    perProvider,
    perMode,
    perApp,
    recentErrors: [...recentErrors].reverse(),
    windowSize: total,
    capacity: MAX_SAMPLES,
  };
}

/** Para tests: zera todos os contadores. */
export function _resetStats(): void {
  samples.length = 0;
  recentErrors.length = 0;
}
