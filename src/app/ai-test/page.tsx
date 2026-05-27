'use client';

import { useEffect, useRef, useState } from 'react';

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

type Mode = 'ask' | 'edit' | 'agent';
type Transport = 'json' | 'stream';

type StreamMeta = {
  app?: string;
  mode?: string;
  scopes?: string[];
  ragHits?: number;
  tools?: string[];
};

export default function AITestPage() {
  const [query, setQuery] = useState('Explique em 2 frases o que é o Flow182.');
  const [mode, setMode] = useState<Mode>('ask');
  const [app, setApp] = useState('flow182');
  const [transport, setTransport] = useState<Transport>('stream');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChatResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<Health | null>(null);

  const [streamText, setStreamText] = useState('');
  const [streamMeta, setStreamMeta] = useState<StreamMeta | null>(null);
  const [streamDone, setStreamDone] = useState<{ latencyMs: number; totalChars: number } | null>(
    null,
  );
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch('/api/ai/chat')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => undefined);
  }, []);

  function cancel() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  }

  async function sendJSON() {
    setLoading(true);
    setError(null);
    setResult(null);
    setStreamText('');
    setStreamMeta(null);
    setStreamDone(null);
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

  async function sendStream() {
    setLoading(true);
    setError(null);
    setResult(null);
    setStreamText('');
    setStreamMeta(null);
    setStreamDone(null);

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ app, mode, query, userId: 'browser-test' }),
        signal: ac.signal,
      });
      if (!res.body) throw new Error('No response body');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        const blocks = buf.split('\n\n');
        buf = blocks.pop() ?? '';
        for (const block of blocks) {
          if (!block.trim()) continue;
          let event = 'message';
          let data = '';
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) event = line.slice(6).trim();
            else if (line.startsWith('data:')) data += line.slice(5).trim();
          }
          if (!data) continue;
          let payload: unknown;
          try {
            payload = JSON.parse(data);
          } catch {
            continue;
          }
          if (event === 'meta') {
            setStreamMeta(payload as StreamMeta);
          } else if (event === 'delta') {
            const content = (payload as { content?: string }).content ?? '';
            setStreamText((prev) => prev + content);
          } else if (event === 'done') {
            setStreamDone(payload as { latencyMs: number; totalChars: number });
          } else if (event === 'error') {
            setError((payload as { error?: string }).error ?? 'stream_error');
          }
        }
      }
    } catch (e) {
      if ((e as { name?: string })?.name !== 'AbortError') {
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  function send() {
    return transport === 'stream' ? sendStream() : sendJSON();
  }

  return (
    <main className="mx-auto my-10 max-w-3xl px-5 font-sans text-zinc-900">
      <h1 className="mb-1 text-2xl font-semibold">AI Layer — teste rápido</h1>
      <p className="mb-5 text-sm text-zinc-500">
        Context Builder → Gateway → Provider real (com streaming SSE)
      </p>

      {health && (
        <div className="mb-5 flex flex-wrap gap-4 rounded-md border border-blue-100 bg-blue-50 p-3 text-sm">
          <span>
            provider: <b>{health.provider}</b>
          </span>
          <span>
            model: <b>{health.model}</b>
          </span>
          <span>
            fallback: <b>{health.fallback || '—'}</b>
          </span>
          <span>
            groq: <b>{health.hasGroq ? 'yes' : 'no'}</b>
          </span>
        </div>
      )}

      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-sm text-zinc-600">App</span>
          <input
            value={app}
            onChange={(e) => setApp(e.target.value)}
            className="mt-1 w-full rounded border border-zinc-300 p-2"
          />
        </label>
        <label className="block">
          <span className="text-sm text-zinc-600">Mode</span>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
            className="mt-1 w-full rounded border border-zinc-300 p-2"
          >
            <option value="ask">ask</option>
            <option value="edit">edit</option>
            <option value="agent">agent</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm text-zinc-600">Transport</span>
          <select
            value={transport}
            onChange={(e) => setTransport(e.target.value as Transport)}
            className="mt-1 w-full rounded border border-zinc-300 p-2"
          >
            <option value="stream">stream (SSE)</option>
            <option value="json">json</option>
          </select>
        </label>
      </div>

      <label className="mb-3 block">
        <span className="text-sm text-zinc-600">Query</span>
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows={4}
          className="mt-1 w-full rounded border border-zinc-300 p-2 font-sans"
        />
      </label>

      <div className="flex gap-2">
        <button
          onClick={send}
          disabled={loading || !query.trim()}
          className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:cursor-wait disabled:bg-zinc-400"
        >
          {loading ? 'Enviando…' : 'Enviar'}
        </button>
        {loading && transport === 'stream' && (
          <button
            onClick={cancel}
            className="rounded border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100"
          >
            Cancelar
          </button>
        )}
      </div>

      {error && <pre className="mt-4 whitespace-pre-wrap text-sm text-red-600">{error}</pre>}

      {transport === 'stream' && (streamText || streamMeta || streamDone) && (
        <div className="mt-5">
          {streamMeta && (
            <div className="mb-2 flex flex-wrap gap-3 rounded-md border border-emerald-100 bg-emerald-50 p-2 text-xs text-emerald-900">
              <span>
                scopes: <b>{streamMeta.scopes?.join(', ')}</b>
              </span>
              <span>
                ragHits: <b>{streamMeta.ragHits}</b>
              </span>
              <span>
                tools: <b>{streamMeta.tools?.length ? streamMeta.tools.join(', ') : '—'}</b>
              </span>
            </div>
          )}
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Resposta {loading && '(streaming…)'}
            </h3>
            <div className="whitespace-pre-wrap text-base leading-relaxed">{streamText || '…'}</div>
          </div>
          {streamDone && (
            <div className="mt-2 text-xs text-zinc-500">
              ✓ done · latency <b>{streamDone.latencyMs}ms</b> · {streamDone.totalChars} chars
            </div>
          )}
        </div>
      )}

      {transport === 'json' && result && (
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
