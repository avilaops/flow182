'use client';
import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Send, Sparkles, Loader2, Code2, Eye, Download, LogOut,
  Paperclip, Palette, Plug, RefreshCw, Copy, Check,
} from 'lucide-react';
import type { SessionUser } from '@/lib/auth';

type Msg = { role: 'user' | 'assistant'; content: string; html?: string };

function Inner({ user }: { user: SessionUser }) {
  const sp = useSearchParams();
  const initial = sp.get('prompt') || '';
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentHtml, setCurrentHtml] = useState<string>('');
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const [copied, setCopied] = useState(false);
  const sentInitial = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initial && !sentInitial.current) {
      sentInitial.current = true;
      send(initial);
    }
  }, [initial]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 9e9, behavior: 'smooth' });
  }, [messages, loading]);

  const extractHtml = (text: string) => {
    const m = text.match(/```html\n([\s\S]*?)```/);
    return m?.[1]?.trim() || '';
  };

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setMessages(m => [...m, { role: 'user', content: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const r = await fetch('/api/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, { role: 'user', content: trimmed }],
        }),
      });
      const data = await r.json();
      const reply = data.reply || data.error || 'Erro';
      const html = extractHtml(reply);
      if (html) setCurrentHtml(html);
      setMessages(m => [...m, { role: 'assistant', content: reply, html }]);
    } catch (e: any) {
      setMessages(m => [...m, { role: 'assistant', content: 'Erro: ' + e.message }]);
    } finally {
      setLoading(false);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(currentHtml);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const download = () => {
    const blob = new Blob([currentHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'flow182-app.html'; a.click();
    URL.revokeObjectURL(url);
  };

  const logout = async () => {
    await fetch('/api/auth/signout', { method: 'POST' });
    window.location.href = '/';
  };

  return (
    <div className="flex h-screen bg-flow-bg text-white">
      {/* Sidebar - chat */}
      <aside className="flex w-[420px] flex-col border-r border-white/5">
        <header className="flex items-center justify-between border-b border-white/5 p-4">
          <Link href="/" className="flex items-center gap-2">
            <Logo size={22} />
            <span className="font-bold">Flow 182</span>
          </Link>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white/5 px-2 py-1">{user.credits} créditos</span>
            <button onClick={logout} title="Sair" className="rounded-full p-2 hover:bg-white/5">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 && (
            <div className="mt-8 text-center">
              <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-flow-pink to-flow-purple">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="mb-2 text-xl font-bold">Olá, {user.name || 'builder'} 👋</h2>
              <p className="text-sm text-white/60">Descreva o app que você quer criar.</p>
              <div className="mt-4 space-y-2">
                {[
                  'Landing page SaaS com pricing',
                  'Dashboard de vendas',
                  'Calculadora de hipoteca',
                ].map(p => (
                  <button
                    key={p}
                    onClick={() => send(p)}
                    className="block w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-left text-sm hover:bg-white/10"
                  >{p}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                m.role === 'user'
                  ? 'bg-gradient-to-br from-flow-pink to-flow-orange'
                  : 'bg-white/5 border border-white/10'
              }`}>
                {m.role === 'assistant'
                  ? m.content.replace(/```html[\s\S]*?```/g, '✨ App gerado — veja o preview →').trim()
                  : m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-white/60">
              <Loader2 className="h-4 w-4 animate-spin" /> Construindo...
            </div>
          )}
        </div>

        <div className="border-t border-white/5 p-4">
          <div className="card rounded-2xl p-2">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
              placeholder={messages.length ? 'Iterar...' : 'Descreva seu app...'}
              rows={2}
              className="w-full resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-white/40"
            />
            <div className="flex items-center justify-between px-1">
              <div className="flex gap-1 text-white/50">
                <button title="Anexar (Pro)" className="rounded-lg p-1.5 hover:bg-white/5"><Paperclip className="h-4 w-4" /></button>
                <button title="Tema (Pro)" className="rounded-lg p-1.5 hover:bg-white/5"><Palette className="h-4 w-4" /></button>
                <button title="Integrações (Pro)" className="rounded-lg p-1.5 hover:bg-white/5"><Plug className="h-4 w-4" /></button>
              </div>
              <button
                onClick={() => send(input)}
                disabled={!input.trim() || loading}
                className="btn-primary !px-4 !py-2 text-xs disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> Enviar
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Preview */}
      <main className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-white/5 p-4">
          <div className="flex gap-1 rounded-full border border-white/10 bg-white/5 p-1">
            <button
              onClick={() => setTab('preview')}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${tab === 'preview' ? 'bg-white text-black' : 'text-white/70'}`}
            ><Eye className="h-3.5 w-3.5" /> Preview</button>
            <button
              onClick={() => setTab('code')}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${tab === 'code' ? 'bg-white text-black' : 'text-white/70'}`}
            ><Code2 className="h-3.5 w-3.5" /> Código</button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => currentHtml && setCurrentHtml(currentHtml + ' ')}
              disabled={!currentHtml}
              title="Recarregar"
              className="rounded-full border border-white/10 p-2 text-white/70 hover:bg-white/5 disabled:opacity-30"
            ><RefreshCw className="h-3.5 w-3.5" /></button>
            <button
              onClick={copyCode}
              disabled={!currentHtml}
              className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs hover:bg-white/5 disabled:opacity-30"
            >{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} Copiar</button>
            <button
              onClick={download}
              disabled={!currentHtml}
              className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-white/90 disabled:opacity-30"
            ><Download className="h-3.5 w-3.5" /> Exportar</button>
          </div>
        </header>

        <div className="flex-1 bg-black/40 p-4">
          {!currentHtml ? (
            <div className="flex h-full items-center justify-center">
              <div className="text-center text-white/40">
                <Sparkles className="mx-auto mb-2 h-8 w-8" />
                <p>Seu app aparecerá aqui</p>
              </div>
            </div>
          ) : tab === 'preview' ? (
            <iframe
              key={currentHtml.length}
              srcDoc={currentHtml}
              className="h-full w-full rounded-xl border border-white/10 bg-white"
              sandbox="allow-scripts allow-forms allow-same-origin"
            />
          ) : (
            <pre className="h-full overflow-auto rounded-xl border border-white/10 bg-flow-panel p-4 text-xs text-white/80"><code>{currentHtml}</code></pre>
          )}
        </div>
      </main>
    </div>
  );
}

function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id="lg2" x1="0" y1="0" x2="32" y2="32">
          <stop offset="0%" stopColor="#FF3D7F" />
          <stop offset="50%" stopColor="#FF7847" />
          <stop offset="100%" stopColor="#7B5CFF" />
        </linearGradient>
      </defs>
      <path d="M16 2c2 6 6 10 12 12-6 2-10 6-12 12-2-6-6-10-12-12 6-2 10-6 12-12z" fill="url(#lg2)" />
    </svg>
  );
}

export default function BuilderClient({ user }: { user: SessionUser }) {
  return <Suspense fallback={null}><Inner user={user} /></Suspense>;
}
