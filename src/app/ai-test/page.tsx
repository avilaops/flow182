'use client';

import { useEffect, useState } from 'react';

type ChatResult = {
  ok: boolean;
  content?: string;
  provider?: string;
  model?: string;
  tokens?: number;
  latencyMs?: number;
  ragHits?: number;
  tools?: string[];
  scopes?: string[];
  attempts?: Array<{ provider: string; model: string; ms: number; error?: string }>;
  error?: string;
};

type Health = {
  ok: boolean;
  provider?: string;
  model?: string;
  fallback?: string;
  hasGroq?: boolean;
};

export default function AITestPage() {
  const [query, setQuery] = useState('Explique em 2 frases o que é o Flow182.');
  const [mode, setMode] = useState<'ask' | 'edit' | 'agent'>('ask');
  const [app, setApp] = useState('flow182');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChatResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    fetch('/api/ai/chat')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => undefined);
  }, []);

  async function send() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ app, mode, query, userId: 'browser-test' }),
      });
      const data = (await r.json()) as ChatResult;
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto my-10 max-w-3xl px-5 font-sans text-zinc-900">
      <h1 className="mb-1 text-2xl font-semibold">AI Layer — teste rápido</h1>
      <p className="mb-5 text-sm text-zinc-500">
        POST <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">/api/ai/chat</code> →
        Context Builder → Gateway → Provider real
      </p>

      {health && (
        <div className="mb-5 flex flex-wrap gap-4 rounded-md border border-blue-100 bg-blue-50 p-3 text-sm">
          <span>provider: <b>{health.provider}</b></span>
          <span>model: <b>{health.model}</b></span>
          <span>fallback: <b>{health.fallback || '—'}</b></span>
          <span>groq: <b>{health.hasGroq ? 'yes' : 'no'}</b></span>
        </div>
      )}

      <label className="mb-3 block">
        <span className="text-sm text-zinc-600">App</span>
        <input
          value={app}
          onChange={(e) => setApp(e.target.value)}
          className="mt-1 w-full rounded border border-zinc-300 p-2"
        />
      </label>

      <label className="mb-3 block">
        <span className="text-sm text-zinc-600">Mode</span>
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as 'ask' | 'edit' | 'agent')}
          className="mt-1 w-full rounded border border-zinc-300 p-2"
        >
          <option value="ask">ask</option>
          <option value="edit">edit</option>
          <option value="agent">agent</option>
        </select>
      </label>

      <label className="mb-3 block">
        <span className="text-sm text-zinc-600">Query</span>
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows={4}
          className="mt-1 w-full rounded border border-zinc-300 p-2 font-sans"
        />
      </label>

      <button
        onClick={send}
        disabled={loading || !query.trim()}
        className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:cursor-wait disabled:bg-zinc-400"
      >
        {loading ? 'Enviando…' : 'Enviar'}
      </button>

      {error && (
        <pre className="mt-4 whitespace-pre-wrap text-sm text-red-600">{error}</pre>
      )}

      {result && (
        <div className="mt-5">
          {result.ok && result.content && (
            <div className="mb-3 rounded-md border border-zinc-200 bg-zinc-50 p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Resposta
              </h3>
              <div className="whitespace-pre-wrap text-base leading-relaxed">{result.content}</div>
            </div>
          )}
          <pre className="overflow-auto whitespace-pre-wrap rounded-md bg-zinc-900 p-4 text-xs text-zinc-100">
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </main>
  );
}
