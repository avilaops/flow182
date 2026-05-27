'use client';

import { useEffect, useState } from 'react';

type AiStats = {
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

export default function AiStatsPage() {
  const [stats, setStats] = useState<AiStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  async function load() {
    try {
      const r = await fetch('/api/ai/stats', { cache: 'no-store' });
      const data = await r.json();
      if (data.ok) {
        setStats(data.stats);
        setError(null);
        setUpdatedAt(Date.now());
      } else {
        setError(data.error ?? 'unknown_error');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    load();
    if (!autoRefresh) return;
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [autoRefresh]);

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 font-sans text-zinc-900">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">AI Layer — Stats</h1>
          <p className="text-xs text-zinc-500">
            Janela rolling in-memory · auto-refresh 5s · {updatedAt ? new Date(updatedAt).toLocaleTimeString() : '—'}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
          />
          Auto-refresh
          <button
            onClick={load}
            className="ml-3 rounded border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-100"
          >
            Refresh
          </button>
        </label>
      </header>

      {error && <pre className="mb-4 whitespace-pre-wrap text-sm text-red-600">{error}</pre>}

      {!stats ? (
        <div className="text-sm text-zinc-500">Carregando…</div>
      ) : (
        <>
          <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card label="Requests" value={stats.totalRequests} hint={`/${stats.capacity} cap`} />
            <Card label="Errors" value={stats.totalErrors} hint={`${stats.errorRate}%`} tone={stats.totalErrors ? 'red' : 'zinc'} />
            <Card label="Avg latency" value={`${stats.avgLatencyMs}ms`} />
            <Card label="p50 / p95" value={`${stats.p50LatencyMs} / ${stats.p95LatencyMs}ms`} />
          </section>

          <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card label="Tokens (total)" value={stats.totalTokens.toLocaleString()} hint={`avg ${stats.avgTokens}/req`} />
            <Card
              label="Custo estimado"
              value={`$${stats.totalCostUsd.toFixed(4)}`}
              hint={`USD · ${stats.totalRequests} req`}
              tone={stats.totalCostUsd > 0 ? 'red' : 'zinc'}
            />
            <Card
              label="Custo médio/req"
              value={`$${stats.totalRequests ? (stats.totalCostUsd / stats.totalRequests).toFixed(6) : '0.000000'}`}
            />
          </section>

          <section className="mb-6">
            <h2 className="mb-2 text-sm font-semibold text-zinc-700">Por provider</h2>
            <table className="w-full table-auto border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-300 text-left text-xs uppercase text-zinc-500">
                  <th className="px-2 py-1">Provider</th>
                  <th className="px-2 py-1">Count</th>
                  <th className="px-2 py-1">Errors</th>
                  <th className="px-2 py-1">Avg ms</th>
                  <th className="px-2 py-1">Tokens</th>
                  <th className="px-2 py-1">Cost</th>
                  <th className="px-2 py-1">Share</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(stats.perProvider).map(([k, v]) => (
                  <tr key={k} className="border-b border-zinc-100">
                    <td className="px-2 py-1 font-medium">{k}</td>
                    <td className="px-2 py-1">{v.count}</td>
                    <td className={'px-2 py-1 ' + (v.errors ? 'text-red-600' : '')}>{v.errors}</td>
                    <td className="px-2 py-1">{v.avgMs}</td>
                    <td className="px-2 py-1">{v.tokens.toLocaleString()}</td>
                    <td className="px-2 py-1">${v.costUsd.toFixed(6)}</td>
                    <td className="px-2 py-1">
                      <Bar pct={stats.totalRequests ? (v.count / stats.totalRequests) * 100 : 0} />
                    </td>
                  </tr>
                ))}
                {Object.keys(stats.perProvider).length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-2 py-2 text-zinc-400">Nenhuma chamada ainda.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>

          <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <BreakdownCard title="Por mode" entries={Object.entries(stats.perMode)} />
            <BreakdownCard title="Por app" entries={Object.entries(stats.perApp)} />
          </section>

          <section>
            <h2 className="mb-2 text-sm font-semibold text-zinc-700">Erros recentes (últimos 20)</h2>
            {stats.recentErrors.length === 0 ? (
              <div className="rounded border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-800">
                ✓ Sem erros na janela atual.
              </div>
            ) : (
              <ul className="space-y-1 rounded border border-red-100 bg-red-50 p-3 text-xs text-red-900">
                {stats.recentErrors.map((e, i) => (
                  <li key={i} className="font-mono">
                    <span className="opacity-60">{e.ts}</span>{' '}
                    <b>{e.provider}</b> · <i>{e.app}</i> · {e.error}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function Card({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'red' | 'zinc';
}) {
  const color = tone === 'red' ? 'border-red-200 bg-red-50' : 'border-zinc-200 bg-white';
  return (
    <div className={`rounded-md border p-3 ${color}`}>
      <div className="text-[11px] uppercase tracking-wide text-zinc-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {hint && <div className="text-[11px] text-zinc-500">{hint}</div>}
    </div>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 w-32 overflow-hidden rounded bg-zinc-200">
      <div className="h-full bg-blue-500" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

function BreakdownCard({ title, entries }: { title: string; entries: [string, number][] }) {
  const total = entries.reduce((a, [, v]) => a + v, 0);
  return (
    <div className="rounded-md border border-zinc-200 bg-white p-3">
      <h3 className="mb-2 text-sm font-semibold text-zinc-700">{title}</h3>
      {entries.length === 0 ? (
        <p className="text-xs text-zinc-400">Nenhum dado.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {entries.map(([k, v]) => (
            <li key={k} className="flex items-center gap-2">
              <span className="w-16 truncate text-xs text-zinc-600">{k}</span>
              <Bar pct={total ? (v / total) * 100 : 0} />
              <span className="ml-auto text-xs">{v}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
