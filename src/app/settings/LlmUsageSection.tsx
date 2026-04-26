'use client';
import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, Loader2, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';

type LlmLog = {
  id: string;
  project_id: number | null;
  model: string | null;
  prompt_chars: number;
  response_chars: number;
  tokens: number | null;
  latency_ms: number;
  status: 'ok' | 'error' | 'rate_limited' | 'rejected';
  flags: string[];
  created_at: string;
};

const STATUS_META: Record<LlmLog['status'], { label: string; color: string; Icon: typeof CheckCircle2 }> = {
  ok: { label: 'OK', color: 'text-green-400', Icon: CheckCircle2 },
  error: { label: 'Erro', color: 'text-red-400', Icon: XCircle },
  rate_limited: { label: 'Rate-limit', color: 'text-amber-400', Icon: Clock },
  rejected: { label: 'Rejeitado', color: 'text-orange-400', Icon: ShieldAlert },
};

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
}

export default function LlmUsageSection() {
  const [logs, setLogs] = useState<LlmLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch('/api/me/llm-logs', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || 'Erro ao carregar');
      setLogs(j.logs || []);
    } catch (e: any) {
      setError(e?.message || 'Falha ao carregar');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const counts = logs.reduce(
    (acc, l) => {
      acc[l.status] = (acc[l.status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );
  const totalTokens = logs.reduce((sum, l) => sum + (l.tokens || 0), 0);
  const avgLatency =
    logs.length > 0 ? Math.round(logs.reduce((s, l) => s + l.latency_ms, 0) / logs.length) : 0;

  return (
    <section className="card mb-6 rounded-2xl p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-flow-pink" />
          <h2 className="text-lg font-semibold">Atividade LLM</h2>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-white/70 hover:bg-white/5 hover:text-white disabled:opacity-40"
          aria-label="Recarregar"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Recarregar
        </button>
      </div>

      <p className="mb-4 text-xs text-white/50">
        Últimas 50 chamadas ao motor de IA. Para sua privacidade, armazenamos apenas métricas
        — nunca o conteúdo das mensagens.
      </p>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat label="Total" value={String(logs.length)} />
        <MiniStat label="Sucesso" value={String(counts.ok || 0)} accent="text-green-400" />
        <MiniStat label="Tokens" value={totalTokens.toLocaleString('pt-BR')} />
        <MiniStat label="Latência média" value={`${avgLatency}ms`} />
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {loading && logs.length === 0 ? (
        <div className="flex items-center gap-2 text-sm text-white/50">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      ) : logs.length === 0 ? (
        <p className="text-sm text-white/50">Nenhuma chamada registrada ainda.</p>
      ) : (
        <ul className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/5 bg-white/[0.02]">
          {logs.map((l) => {
            const meta = STATUS_META[l.status] || STATUS_META.error;
            const Icon = meta.Icon;
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-xs">
                <span className={`inline-flex items-center gap-1.5 ${meta.color}`}>
                  <Icon className="h-3.5 w-3.5" />
                  {meta.label}
                </span>
                <span className="font-mono text-white/80">{l.model || '—'}</span>
                <span className="text-white/50">{fmtTime(l.created_at)}</span>
                <span className="text-white/40">{l.latency_ms}ms</span>
                {l.tokens != null && <span className="text-white/40">{l.tokens} tok</span>}
                {l.prompt_chars > 0 && (
                  <span className="text-white/30">
                    in {l.prompt_chars} / out {l.response_chars}
                  </span>
                )}
                {l.flags && l.flags.length > 0 && (
                  <span className="ml-auto flex flex-wrap gap-1">
                    {l.flags.map((f) => (
                      <span
                        key={f}
                        className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300"
                      >
                        {f}
                      </span>
                    ))}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
      <div className="text-[10px] uppercase tracking-wider text-white/40">{label}</div>
      <div className={`mt-1 text-lg font-bold ${accent || 'text-white'}`}>{value}</div>
    </div>
  );
}
