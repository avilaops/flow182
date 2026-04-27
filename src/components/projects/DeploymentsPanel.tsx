'use client';

import { useCallback, useEffect, useState } from 'react';

type Deployment = {
  id: number;
  provider: 'github' | 'hetzner';
  url: string | null;
  status: 'pending' | 'ok' | 'error';
  error: string | null;
  created_at: string;
};

function StatusBadge({ status }: { status: Deployment['status'] }) {
  const cls =
    status === 'ok'
      ? 'bg-emerald-900/40 text-emerald-300 border-emerald-700'
      : status === 'error'
        ? 'bg-red-900/40 text-red-300 border-red-700'
        : 'bg-amber-900/40 text-amber-300 border-amber-700';
  return (
    <span className={`px-2 py-0.5 text-xs rounded border ${cls}`}>{status}</span>
  );
}

export default function DeploymentsPanel({ projectId }: { projectId: number }) {
  const [items, setItems] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/deploy`);
      if (!r.ok) throw new Error(`http ${r.status}`);
      const j = (await r.json()) as { deployments: Deployment[] };
      setItems(j.deployments);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'erro');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function deploy() {
    setDeploying(true);
    setError(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/deploy`, {
        method: 'POST',
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error || `http ${r.status}`);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'erro');
    } finally {
      setDeploying(false);
    }
  }

  return (
    <div className="border border-zinc-800 rounded-lg bg-zinc-950">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
        <h3 className="text-sm font-semibold text-zinc-200">Deploys</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="px-3 py-1 text-xs rounded border border-zinc-800 text-zinc-300 hover:bg-zinc-900 disabled:opacity-50"
          >
            {loading ? '…' : 'Atualizar'}
          </button>
          <button
            type="button"
            onClick={() => void deploy()}
            disabled={deploying}
            className="px-3 py-1 text-xs rounded bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50"
          >
            {deploying ? 'Enviando…' : 'Deploy agora'}
          </button>
        </div>
      </div>
      {error && (
        <div className="px-4 py-2 text-xs text-red-400 border-b border-zinc-800">
          {error}
        </div>
      )}
      <ul className="divide-y divide-zinc-800">
        {items.length === 0 && !loading && (
          <li className="px-4 py-3 text-sm text-zinc-500">Nenhum deploy ainda.</li>
        )}
        {items.map((d) => (
          <li
            key={d.id}
            className="flex items-center justify-between px-4 py-2 text-sm"
          >
            <div className="flex items-center gap-3">
              <span className="text-zinc-300 font-mono text-xs">{d.provider}</span>
              <StatusBadge status={d.status} />
              {d.url && (
                <a
                  href={d.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:underline text-xs"
                >
                  abrir
                </a>
              )}
              {d.error && (
                <span className="text-xs text-red-400" title={d.error}>
                  erro
                </span>
              )}
            </div>
            <span className="text-xs text-zinc-500">
              {new Date(d.created_at).toLocaleString('pt-BR')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
