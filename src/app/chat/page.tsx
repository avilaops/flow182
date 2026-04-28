'use client';

import { useEffect, useRef, useState } from 'react';

type Role = 'user' | 'assistant' | 'system';
type Msg = { role: Role; content: string };
type Mode = 'ask' | 'edit' | 'agent';

type StreamMeta = {
  app?: string;
  mode?: string;
  scopes?: string[];
  ragHits?: number;
  tools?: string[];
  conversationId?: string | null;
};

type ConversationRow = {
  id: string;
  user_id: string | null;
  app: string;
  mode: string;
  title: string | null;
  created_at: string;
  updated_at: string;
};

type Health = {
  ok: boolean;
  provider?: string;
  model?: string;
  fallback?: string;
  hasGroq?: boolean;
};

const USER_KEY = 'flow182.chat.userId.v1';

function getOrCreateUserId(): string {
  if (typeof window === 'undefined') return '';
  let v = localStorage.getItem(USER_KEY);
  if (!v) {
    v = 'browser-' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(USER_KEY, v);
  }
  return v;
}

export default function ChatPage() {
  const [userId, setUserId] = useState('');
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<Mode>('ask');
  const [app, setApp] = useState('flow182');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [lastMeta, setLastMeta] = useState<StreamMeta | null>(null);
  const [lastDone, setLastDone] = useState<{ latencyMs: number; totalChars: number } | null>(null);
  const [persistError, setPersistError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Init: userId, health, lista conversas.
  useEffect(() => {
    const id = getOrCreateUserId();
    setUserId(id);
    fetch('/api/ai/chat')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => undefined);
    refreshConversations(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll ao final.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  async function refreshConversations(uid?: string) {
    const u = uid ?? userId;
    if (!u) return;
    try {
      const r = await fetch(`/api/ai/conversations?userId=${encodeURIComponent(u)}&limit=50`);
      const data = await r.json();
      if (data.ok) setConversations(data.conversations as ConversationRow[]);
      else setPersistError(data.error ?? 'list_failed');
    } catch (e) {
      setPersistError(e instanceof Error ? e.message : String(e));
    }
  }

  async function newConversation() {
    setActiveId(null);
    setMessages([]);
    setLastMeta(null);
    setLastDone(null);
    setError(null);
    setInput('');
  }

  async function openConversation(id: string) {
    setError(null);
    setLastMeta(null);
    setLastDone(null);
    try {
      const r = await fetch(`/api/ai/conversations/${id}?userId=${encodeURIComponent(userId)}`);
      const data = await r.json();
      if (!data.ok) {
        setError(data.error ?? 'open_failed');
        return;
      }
      setActiveId(id);
      setApp(data.conversation.app ?? 'flow182');
      setMode((data.conversation.mode as Mode) ?? 'ask');
      const loaded = (data.messages as Array<{ role: Role; content: string }>).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      setMessages(loaded);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function deleteConversation(id: string) {
    if (!confirm('Arquivar esta conversa?')) return;
    try {
      await fetch(`/api/ai/conversations/${id}?userId=${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      if (activeId === id) newConversation();
      refreshConversations();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function cancel() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  }

  async function ensureConversation(): Promise<string | null> {
    if (activeId) return activeId;
    try {
      const r = await fetch('/api/ai/conversations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId, app, mode }),
      });
      const data = await r.json();
      if (!data.ok) {
        setPersistError(data.error ?? 'create_failed');
        return null;
      }
      setActiveId(data.conversation.id);
      return data.conversation.id as string;
    } catch (e) {
      setPersistError(e instanceof Error ? e.message : String(e));
      return null;
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setError(null);
    setLastMeta(null);
    setLastDone(null);
    setPersistError(null);

    const convId = await ensureConversation();

    const history: Msg[] = [...messages, { role: 'user', content: text }];
    const draft: Msg[] = [...history, { role: 'assistant', content: '' }];
    setMessages(draft);
    setInput('');
    setLoading(true);

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          app,
          mode,
          userId,
          messages: history,
          conversationId: convId,
        }),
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
            setLastMeta(payload as StreamMeta);
          } else if (event === 'delta') {
            const piece = (payload as { content?: string }).content ?? '';
            setMessages((prev) => {
              const copy = prev.slice();
              const last = copy[copy.length - 1];
              if (last && last.role === 'assistant') {
                copy[copy.length - 1] = { ...last, content: last.content + piece };
              }
              return copy;
            });
          } else if (event === 'done') {
            setLastDone(payload as { latencyMs: number; totalChars: number });
          } else if (event === 'error') {
            setError((payload as { error?: string }).error ?? 'stream_error');
          }
        }
      }

      // Atualiza lista (título pode ter sido definido).
      refreshConversations();
    } catch (e) {
      if ((e as { name?: string })?.name !== 'AbortError') {
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <main className="mx-auto flex h-screen max-w-6xl gap-3 px-4 py-4 font-sans text-zinc-900">
      {/* Sidebar */}
      <aside className="flex w-64 flex-col rounded-md border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 p-3">
          <button
            onClick={newConversation}
            className="w-full rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700"
          >
            + Nova conversa
          </button>
          <p className="mt-2 text-[10px] text-zinc-400">user: {userId.slice(0, 12)}…</p>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {conversations.length === 0 && (
            <div className="p-2 text-xs text-zinc-400">Nenhuma conversa ainda.</div>
          )}
          {conversations.map((c) => (
            <div
              key={c.id}
              className={
                'group mb-1 flex cursor-pointer items-center justify-between rounded px-2 py-1.5 text-sm hover:bg-zinc-100 ' +
                (activeId === c.id ? 'bg-blue-50 hover:bg-blue-50' : '')
              }
              onClick={() => openConversation(c.id)}
            >
              <span className="truncate">{c.title || '(sem título)'}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation(c.id);
                }}
                className="ml-2 hidden text-xs text-red-500 hover:underline group-hover:inline"
              >
                ×
              </button>
            </div>
          ))}
        </div>
        {persistError && (
          <div className="border-t border-amber-200 bg-amber-50 p-2 text-[10px] text-amber-800">
            ⚠ {persistError}
          </div>
        )}
      </aside>

      {/* Main panel */}
      <section className="flex flex-1 flex-col">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">Flow182 Chat</h1>
            <p className="text-xs text-zinc-500">
              multi-turn · streaming SSE · histórico em Postgres
              {activeId ? ` · conv ${activeId.slice(0, 8)}` : ' · (nova)'}
            </p>
          </div>
          {health && (
            <div className="flex flex-wrap gap-3 rounded-md border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs">
              <span>provider: <b>{health.provider}</b></span>
              <span>model: <b>{health.model}</b></span>
              <span>groq: <b>{health.hasGroq ? 'on' : 'off'}</b></span>
            </div>
          )}
        </header>

        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs text-zinc-600">App</span>
            <input
              value={app}
              onChange={(e) => setApp(e.target.value)}
              className="mt-0.5 w-full rounded border border-zinc-300 p-1.5 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-zinc-600">Mode</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
              className="mt-0.5 w-full rounded border border-zinc-300 p-1.5 text-sm"
            >
              <option value="ask">ask</option>
              <option value="edit">edit</option>
              <option value="agent">agent</option>
            </select>
          </label>
        </div>

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto rounded-md border border-zinc-200 bg-zinc-50 p-4"
        >
          {messages.length === 0 && (
            <div className="text-sm text-zinc-400">
              Nenhuma mensagem. Digite abaixo e pressione Enter para começar.
            </div>
          )}
          <div className="space-y-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === 'user'
                    ? 'ml-auto max-w-[85%] rounded-lg bg-blue-600 px-3 py-2 text-sm text-white'
                    : 'mr-auto max-w-[85%] rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm'
                }
              >
                <div className="mb-1 text-[10px] uppercase tracking-wide opacity-60">{m.role}</div>
                <div className="whitespace-pre-wrap leading-relaxed">
                  {m.content || (loading && i === messages.length - 1 ? '…' : '')}
                </div>
              </div>
            ))}
          </div>
        </div>

        {lastMeta && (
          <div className="mt-2 flex flex-wrap gap-3 rounded-md border border-emerald-100 bg-emerald-50 px-2 py-1 text-[11px] text-emerald-900">
            <span>scopes: <b>{lastMeta.scopes?.join(', ')}</b></span>
            <span>ragHits: <b>{lastMeta.ragHits}</b></span>
            <span>tools: <b>{lastMeta.tools?.length ? lastMeta.tools.join(', ') : '—'}</b></span>
            {lastMeta.conversationId && <span>· conv {lastMeta.conversationId.slice(0, 8)}</span>}
            {lastDone && <span>· {lastDone.latencyMs}ms · {lastDone.totalChars} chars</span>}
          </div>
        )}

        {error && <pre className="mt-2 whitespace-pre-wrap text-xs text-red-600">{error}</pre>}

        <div className="mt-3 flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            placeholder="Mensagem (Enter envia, Shift+Enter quebra linha)…"
            className="flex-1 rounded border border-zinc-300 p-2 text-sm font-sans"
          />
          <div className="flex flex-col gap-1">
            <button
              onClick={send}
              disabled={loading || !input.trim()}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:cursor-wait disabled:bg-zinc-400"
            >
              {loading ? '…' : 'Enviar'}
            </button>
            {loading && (
              <button
                onClick={cancel}
                className="rounded border border-zinc-300 px-4 py-1 text-xs hover:bg-zinc-100"
              >
                Cancelar
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
