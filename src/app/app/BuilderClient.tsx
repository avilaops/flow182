'use client';
import { useState, useEffect, useRef, Suspense, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Send, Sparkles, Loader2, Code2, Eye, Download, LogOut,
  Paperclip, Palette, Plug, RefreshCw, Copy, Check,
  FolderOpen, Plus, Trash2, Pencil,
  Globe, Lock, Share2, LayoutGrid,
} from 'lucide-react';
import type { SessionUser } from '@/lib/auth';

type Msg = { role: 'user' | 'assistant'; content: string; html?: string };

function prettyModelLabel(id: string): string {
  if (id.startsWith('ollama:gemma2:2b')) return 'Gemma 2 2B (local) ⭐';
  if (id.startsWith('ollama:gemma3')) return 'Gemma 3 (local) ⭐';
  if (id.startsWith('ollama:gemma')) return id.replace('ollama:', 'Gemma · ') + ' (local)';
  if (id.startsWith('ollama:')) return id.replace('ollama:', '') + ' (local)';
  return id;
}
type ProjectSummary = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  status: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
};

function Inner({ user }: { user: SessionUser }) {
  const sp = useSearchParams();
  const initial = sp.get('prompt') || '';
  const initialProjectId = (() => {
    const v = sp.get('project');
    const n = v ? Number(v) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  })();

  const [projectId, setProjectId] = useState<number | null>(initialProjectId);
  const [projectName, setProjectName] = useState<string>('');
  const [projectSlug, setProjectSlug] = useState<string>('');
  const [isPublic, setIsPublic] = useState<boolean>(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [credits, setCredits] = useState<number>(user.credits);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsOpen, setProjectsOpen] = useState(false);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentHtml, setCurrentHtml] = useState<string>('');
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const [copied, setCopied] = useState(false);
  const [model, setModel] = useState<string>('llama-3.3-70b-versatile');
  const [availableModels, setAvailableModels] = useState<string[]>(['llama-3.3-70b-versatile']);
  const [modelsLoading, setModelsLoading] = useState(false);
  const sentInitial = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setModelsLoading(true);
    fetch('/api/models')
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        const list = Array.isArray(j?.data) ? j.data : [];
        const ids = list
          .filter((m: any) => m?.active !== false)
          .map((m: any) => m?.id as string)
          .filter((id: string) => typeof id === 'string')
          .filter((id: string) => !/whisper|tts|playai|guard/i.test(id));
        // Recomendado para código: Gemma (Ollama, local) primeiro,
        // depois Llama grande, depois o resto.
        const score = (id: string): number => {
          if (id.startsWith('ollama:gemma')) return 0;
          if (id.startsWith('ollama:')) return 1;
          if (/llama-3\.3-70b/i.test(id)) return 2;
          if (/gpt-oss-120b/i.test(id)) return 3;
          if (/llama-3\.1-8b/i.test(id)) return 4;
          return 5;
        };
        const sorted = [...ids].sort((a, b) => score(a) - score(b));
        if (sorted.length) {
          setAvailableModels(sorted);
          setModel((prev) => sorted.includes(prev) ? prev : sorted[0]);
        }
      })
      .catch(() => { /* keep fallback */ })
      .finally(() => { if (!cancelled) setModelsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const refreshProjects = useCallback(async () => {
    try {
      const r = await fetch('/api/projects');
      const j = await r.json();
      setProjects(Array.isArray(j?.projects) ? j.projects : []);
    } catch {}
  }, []);

  useEffect(() => { refreshProjects(); }, [refreshProjects]);

  // Hydrate from existing project (if ?project=ID)
  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/projects/${projectId}`);
        if (!r.ok) {
          if (!cancelled) setProjectId(null);
          return;
        }
        const j = await r.json();
        if (cancelled) return;
        setProjectName(j?.project?.name || '');
        setProjectSlug(j?.project?.slug || '');
        setIsPublic(!!j?.project?.is_public);
        const msgs: Msg[] = (Array.isArray(j?.messages) ? j.messages : [])
          .filter((m: any) => m?.role === 'user' || m?.role === 'assistant')
          .map((m: any) => ({ role: m.role, content: m.content }));
        setMessages(msgs);
        if (typeof j?.html === 'string') setCurrentHtml(j.html || '');
      } catch {
        if (!cancelled) setProjectId(null);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  useEffect(() => {
    if (initial && !sentInitial.current && !initialProjectId) {
      sentInitial.current = true;
      send(initial);
    }
  }, [initial, initialProjectId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 9e9, behavior: 'smooth' });
  }, [messages, loading]);

  const extractHtml = (text: string) => {
    const m = text.match(/```html\n([\s\S]*?)```/);
    return m?.[1]?.trim() || '';
  };

  const setProjectInUrl = (id: number) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('project', String(id));
      url.searchParams.delete('prompt');
      window.history.replaceState({}, '', url.toString());
    } catch {}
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
          model,
          project_id: projectId,
          messages: [...messages, { role: 'user', content: trimmed }],
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        setMessages(m => [...m, { role: 'assistant', content: '❌ ' + (data?.error || 'Erro') }]);
        return;
      }
      const reply: string = data.reply || '';
      const html = extractHtml(reply);
      if (html) setCurrentHtml(html);
      setMessages(m => [...m, { role: 'assistant', content: reply, html }]);
      if (typeof data?.project_id === 'number') {
        if (!projectId) setProjectInUrl(data.project_id);
        setProjectId(data.project_id);
      }
      setCredits((c) => Math.max(0, c - 1));
      refreshProjects();
    } catch (e: any) {
      setMessages(m => [...m, { role: 'assistant', content: 'Erro: ' + e.message }]);
    } finally {
      setLoading(false);
    }
  };

  const newProject = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('project');
      url.searchParams.delete('prompt');
      window.history.replaceState({}, '', url.toString());
    } catch {}
    sentInitial.current = false;
    setProjectId(null);
    setProjectName('');
    setProjectSlug('');
    setIsPublic(false);
    setMessages([]);
    setCurrentHtml('');
    setProjectsOpen(false);
  };

  const openProject = (id: number) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('project', String(id));
      url.searchParams.delete('prompt');
      window.history.replaceState({}, '', url.toString());
    } catch {}
    sentInitial.current = true;
    setProjectId(id);
    setMessages([]);
    setCurrentHtml('');
    setProjectsOpen(false);
  };

  const removeProject = async (id: number) => {
    if (!confirm('Excluir este projeto?')) return;
    await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    if (projectId === id) newProject();
    refreshProjects();
  };

  const commitRename = async () => {
    const next = renameValue.trim();
    setRenaming(false);
    if (!projectId || !next || next === projectName) return;
    setProjectName(next);
    try {
      await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: next }),
      });
      refreshProjects();
    } catch {}
  };

  const togglePublic = async () => {
    if (!projectId) return;
    const next = !isPublic;
    setIsPublic(next);
    try {
      const r = await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_public: next }),
      });
      if (!r.ok) {
        setIsPublic(!next);
        return;
      }
      refreshProjects();
      if (next && projectSlug && typeof window !== 'undefined') {
        try {
          await navigator.clipboard.writeText(window.location.origin + '/share/' + projectSlug);
          setLinkCopied(true);
          setTimeout(() => setLinkCopied(false), 2000);
        } catch {}
      }
    } catch {
      setIsPublic(!next);
    }
  };

  const copyShareLink = async () => {
    if (!projectSlug || typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.origin + '/share/' + projectSlug);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {}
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
    const name = (projectName || 'flow182-app').replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
    a.href = url; a.download = name + '.html'; a.click();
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
        <header className="flex items-center justify-between gap-2 border-b border-white/5 p-4">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <Logo size={22} />
            <span className="font-bold">Flow 182</span>
          </Link>
          <div className="flex items-center gap-1.5 text-xs">
            <Link
              href="/dashboard"
              title="Dashboard"
              className="rounded-full bg-white/5 p-1.5 hover:bg-white/10"
            ><LayoutGrid className="h-3.5 w-3.5" /></Link>
            <button
              onClick={() => setProjectsOpen((o) => !o)}
              title="Meus projetos"
              className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1 hover:bg-white/10"
            ><FolderOpen className="h-3.5 w-3.5" /> {projects.length}</button>
            <button
              onClick={newProject}
              title="Novo projeto"
              className="rounded-full bg-white/5 p-1.5 hover:bg-white/10"
            ><Plus className="h-3.5 w-3.5" /></button>
            <select
              aria-label="Modelo"
              title={`Modelo (${availableModels.length} disponíveis)`}
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={loading}
              className="max-w-[170px] truncate rounded-full bg-white/5 px-2 py-1 text-[11px] outline-none hover:bg-white/10 disabled:opacity-50"
            >
              {availableModels.map((m) => (
                <option key={m} value={m} className="bg-flow-bg">{prettyModelLabel(m)}</option>
              ))}
            </select>
            {modelsLoading && <Loader2 className="h-3 w-3 animate-spin opacity-60" />}
            <span className="rounded-full bg-white/5 px-2 py-1" title="Créditos restantes">{credits} cr.</span>
            <button onClick={logout} title="Sair" className="rounded-full p-2 hover:bg-white/5">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {projectId && (
          <div className="flex items-center justify-between gap-2 border-b border-white/5 px-4 py-2 text-xs text-white/70">
            {renaming ? (
              <input
                aria-label="Nome do projeto"
                autoFocus
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename();
                  if (e.key === 'Escape') setRenaming(false);
                }}
                className="flex-1 rounded-md bg-white/10 px-2 py-1 outline-none"
              />
            ) : (
              <button
                onClick={() => { setRenameValue(projectName); setRenaming(true); }}
                className="flex flex-1 items-center gap-1.5 truncate text-left hover:text-white"
                title="Renomear"
              >
                <span className="truncate font-medium">{projectName || 'Projeto'}</span>
                <Pencil className="h-3 w-3 opacity-60" />
              </button>
            )}
            <div className="flex items-center gap-1">
              <button
                onClick={togglePublic}
                title={isPublic ? 'Tornar privado' : 'Compartilhar publicamente'}
                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold transition ${
                  isPublic
                    ? 'bg-gradient-to-r from-flow-pink to-flow-orange text-white'
                    : 'bg-white/5 text-white/60 hover:bg-white/10'
                }`}
              >
                {isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                {isPublic ? 'Público' : 'Privado'}
              </button>
              {isPublic && projectSlug && (
                <button
                  onClick={copyShareLink}
                  title="Copiar link de compartilhamento"
                  className="rounded-full bg-white/5 p-1.5 text-white/70 hover:bg-white/10"
                >
                  {linkCopied ? <Check className="h-3 w-3 text-green-400" /> : <Share2 className="h-3 w-3" />}
                </button>
              )}
            </div>
          </div>
        )}

        {projectsOpen && (
          <div className="max-h-72 overflow-y-auto border-b border-white/5 bg-black/20 p-2">
            {projects.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-white/40">Nenhum projeto ainda.</p>
            ) : projects.map((p) => (
              <div
                key={p.id}
                className={`group flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${
                  p.id === projectId ? 'bg-white/10' : 'hover:bg-white/5'
                }`}
              >
                <button
                  onClick={() => openProject(p.id)}
                  className="flex-1 truncate text-left"
                  title={p.name}
                >
                  <div className="truncate font-medium">{p.name}</div>
                  <div className="truncate text-[10px] text-white/40">
                    {new Date(p.updated_at).toLocaleString('pt-BR')}
                  </div>
                </button>
                <button
                  onClick={() => removeProject(p.id)}
                  className="rounded p-1 text-white/40 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-red-400"
                  title="Excluir"
                ><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        )}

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
              {projects.length > 0 && (
                <div className="mt-6 text-left">
                  <div className="mb-2 px-1 text-[10px] uppercase tracking-wider text-white/40">Recentes</div>
                  <div className="space-y-1">
                    {projects.slice(0, 5).map((p) => (
                      <button
                        key={p.id}
                        onClick={() => openProject(p.id)}
                        className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-xs hover:bg-white/10"
                      >
                        <FolderOpen className="h-3.5 w-3.5 shrink-0 text-white/50" />
                        <span className="truncate">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
              aria-label="Mensagem"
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
              title="Preview"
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
