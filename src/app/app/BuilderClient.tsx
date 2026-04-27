'use client';
import { useState, useEffect, useRef, Suspense, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Send, Sparkles, Loader2, Code2, Eye, Download, LogOut,
  Paperclip, Palette, Plug, RefreshCw, Copy, Check,
  FolderOpen, Plus, Trash2, Pencil,
  Globe, Lock, Share2, LayoutGrid, Database, History,
} from 'lucide-react';
import type { SessionUser } from '@/lib/auth';

type Msg = { role: 'user' | 'assistant'; content: string; html?: string };

function prettyModelLabel(id: string): string {
  if (!id.startsWith('ollama:')) return id;
  const tag = id.slice('ollama:'.length);
  // ex.: "gemma3:4b" -> "Gemma 3 · 4b (local)"
  const m = tag.match(/^gemma(\d+)(?::(.+))?$/i);
  if (m) {
    const ver = m[1];
    const size = m[2] ? ` · ${m[2]}` : '';
    return `Gemma ${ver}${size} (local) ⭐`;
  }
  return `${tag} (local)`;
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
  const [tab, setTab] = useState<'preview' | 'code' | 'data' | 'versions'>('preview');
  const [copied, setCopied] = useState(false);
  const [builderMeta, setBuilderMeta] = useState<{ templateId: string | null; blocks: string[]; schemaSql: string; schemaTables: Array<{ name: string; label?: string; columns: Array<{ name: string; type: string; notNull?: boolean; references?: { table: string; column: string } }> }> } | null>(null);
  const [editingMeta, setEditingMeta] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [draftTemplate, setDraftTemplate] = useState<string>('');
  const [draftBlocks, setDraftBlocks] = useState<string[]>([]);
  // Schema editor state
  type EditorCol = { name: string; type: string; pk: boolean; nullable: boolean; fkTable: string; fkColumn: string };
  type EditorTable = { name: string; label: string; columns: EditorCol[] };
  const [editingSchema, setEditingSchema] = useState(false);
  const [savingSchema, setSavingSchema] = useState(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [draftTables, setDraftTables] = useState<EditorTable[]>([]);
  const [rebuilding, setRebuilding] = useState(false);
  const [registry, setRegistry] = useState<{ templates: Array<{ id: string; name: string; short: string; defaultBlocks: string[] }>; blocks: Array<{ id: string; name: string; description: string }> } | null>(null);
  const [activity, setActivity] = useState<Array<{ id: number; created_at: string; model: string | null; prompt_chars: number; response_chars: number; tokens: number | null; latency_ms: number; status: string; error: string | null }> | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [versions, setVersions] = useState<Array<{ id: number; source: 'build' | 'rebuild' | 'onboarding' | 'revert'; note: string | null; created_at: string; size: number }> | null>(null);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [reverting, setReverting] = useState<number | null>(null);

  const fetchVersions = useCallback(async () => {
    if (!projectId) return;
    setVersionsLoading(true);
    try {
      const r = await fetch(`/api/projects/${projectId}/versions`);
      const j = await r.json();
      setVersions(Array.isArray(j?.versions) ? j.versions : []);
    } catch {
      setVersions([]);
    } finally {
      setVersionsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (tab !== 'versions' || !projectId) return;
    fetchVersions();
  }, [tab, projectId, fetchVersions]);

  useEffect(() => {
    if (tab !== 'data' || !projectId) return;
    setActivityLoading(true);
    fetch(`/api/projects/${projectId}/activity`)
      .then((r) => r.json())
      .then((j) => setActivity(Array.isArray(j?.calls) ? j.calls : []))
      .catch(() => setActivity([]))
      .finally(() => setActivityLoading(false));
  }, [tab, projectId, currentHtml]);
  // Single-model: o backend ignora qualquer model enviado pelo cliente e usa
  // sempre o modelo configurado em OLLAMA_MODEL. Buscamos o id canônico via
  // /api/models para exibir o label correto na UI.
  const [model, setModel] = useState<string>('ollama:gemma3:4b');
  const [availableModels, setAvailableModels] = useState<string[]>(['ollama:gemma3:4b']);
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
          .map((m: any) => m?.id as string)
          .filter((id: string) => typeof id === 'string' && id.length > 0);
        if (ids.length) {
          setAvailableModels(ids);
          setModel(ids[0]);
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
        // Builder metadata (template_id / blocks_json / schema_json)
        const tplId: string | null = (typeof j?.project?.template_id === 'string' && j.project.template_id) || null;
        const blocks: string[] = Array.isArray(j?.project?.blocks_json) ? j.project.blocks_json : [];
        const schema = j?.project?.schema_json && typeof j.project.schema_json === 'object' ? j.project.schema_json : null;
        const schemaSql: string = typeof schema?.sql === 'string' ? schema.sql : '';
        const schemaTables = Array.isArray(schema?.tables) ? schema.tables : [];
        if (tplId || blocks.length || schemaSql) {
          setBuilderMeta({ templateId: tplId, blocks, schemaSql, schemaTables });
        } else {
          setBuilderMeta(null);
        }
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
    if (!confirm('Excluir este app?')) return;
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
              title="Meus apps"
              className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1 hover:bg-white/10"
            ><FolderOpen className="h-3.5 w-3.5" /> {projects.length}</button>
            <button
              onClick={newProject}
              title="Novo app"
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
                aria-label="Nome do app"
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
                <span className="truncate font-medium">{projectName || 'App'}</span>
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
              {projectId && (
                <button
                  onClick={() => { window.location.href = `/api/projects/${projectId}/export`; }}
                  title="Baixar ZIP"
                  className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1 text-[10px] font-semibold text-white/70 hover:bg-white/10"
                >
                  <Download className="h-3 w-3" /> Baixar ZIP
                </button>
              )}
            </div>
          </div>
        )}

        {projectsOpen && (
          <div className="max-h-72 overflow-y-auto border-b border-white/5 bg-black/20 p-2">
            {projects.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-white/40">Nenhum app ainda.</p>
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
            {builderMeta && (
              <button
                onClick={() => setTab('data')}
                className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${tab === 'data' ? 'bg-white text-black' : 'text-white/70'}`}
              ><Database className="h-3.5 w-3.5" /> Modelo de dados</button>
            )}
            {projectId && (
              <button
                onClick={() => setTab('versions')}
                className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${tab === 'versions' ? 'bg-white text-black' : 'text-white/70'}`}
              ><History className="h-3.5 w-3.5" /> Versões</button>
            )}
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
          {tab === 'versions' ? (
            <div className="flex h-full flex-col gap-3 overflow-auto">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">Histórico de gerações</div>
                  <div className="text-xs text-white/50">Cada build/rebuild/revert cria uma versão imutável.</div>
                </div>
                <button
                  onClick={fetchVersions}
                  disabled={versionsLoading || !projectId}
                  className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/80 hover:bg-white/10 disabled:opacity-50"
                ><RefreshCw className={`h-3 w-3 ${versionsLoading ? 'animate-spin' : ''}`} /> Atualizar</button>
              </div>
              {versionsLoading && versions === null ? (
                <div className="text-xs text-white/40">Carregando…</div>
              ) : !versions || versions.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-flow-panel p-6 text-center text-xs text-white/40">
                  Nenhuma versão registrada ainda. Gere o app para começar o histórico.
                </div>
              ) : (
                <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-flow-panel">
                  {versions.map((v) => {
                    const badgeColor = v.source === 'build'
                      ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                      : v.source === 'rebuild'
                      ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                      : v.source === 'onboarding'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-purple-500/15 text-purple-300 border-purple-500/30';
                    const sizeKb = (v.size / 1024).toFixed(1);
                    return (
                      <li key={v.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
                        <span className="w-10 shrink-0 font-mono text-white/40">#{v.id}</span>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badgeColor}`}>
                          {v.source}
                        </span>
                        <span className="w-44 shrink-0 text-white/60">{new Date(v.created_at).toLocaleString('pt-BR')}</span>
                        <span className="flex-1 truncate text-white/40">
                          {v.note || `${v.size.toLocaleString('pt-BR')} chars · ${sizeKb} KB`}
                        </span>
                        <button
                          disabled={reverting !== null || !projectId}
                          onClick={async () => {
                            if (!projectId) return;
                            if (!confirm(`Restaurar versão #${v.id}? O HTML atual será sobrescrito (mas salvo como nova versão).`)) return;
                            setReverting(v.id);
                            try {
                              const res = await fetch(`/api/projects/${projectId}/versions/${v.id}/revert`, { method: 'POST' });
                              const j = await res.json().catch(() => ({}));
                              if (!res.ok) throw new Error(j?.error || `HTTP ${res.status}`);
                              if (typeof j.html === 'string') setCurrentHtml(j.html);
                              setMessages((m) => [...m, { role: 'assistant', content: `↩️ Revertido para versão #${v.id}.` }]);
                              setTab('preview');
                              fetchVersions();
                            } catch (err: any) {
                              alert(err?.message || 'Erro ao restaurar');
                            } finally {
                              setReverting(null);
                            }
                          }}
                          className="shrink-0 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/80 hover:bg-white/10 disabled:opacity-40"
                        >{reverting === v.id ? 'Restaurando…' : 'Restaurar'}</button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : tab === 'data' ? (
            builderMeta ? (
              <div className="flex h-full flex-col gap-3 overflow-auto">
                {editingMeta ? (
                  <div className="rounded-xl border border-cf-orange/40 bg-flow-panel p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="text-xs uppercase tracking-wide text-cf-orange">Editar template e blocos</div>
                      <button
                        onClick={() => { setEditingMeta(false); setMetaError(null); }}
                        className="text-xs text-white/50 hover:text-white"
                      >Cancelar</button>
                    </div>
                    <div className="mb-3">
                      <div className="mb-1.5 text-[11px] uppercase tracking-wide text-white/50">Template</div>
                      <div className="grid gap-1.5 sm:grid-cols-3">
                        {(registry?.templates || []).map((t) => (
                          <button
                            key={t.id}
                            onClick={() => setDraftTemplate(t.id)}
                            className={`rounded-lg border px-3 py-2 text-left text-xs transition ${draftTemplate === t.id ? 'border-cf-orange bg-cf-orange/10 text-white' : 'border-white/10 bg-black/30 text-white/70 hover:border-white/20'}`}
                          >
                            <div className="font-semibold">{t.name}</div>
                            <div className="text-[10px] text-white/50">{t.short}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="mb-3">
                      <div className="mb-1.5 text-[11px] uppercase tracking-wide text-white/50">Blocos ({draftBlocks.length}/20)</div>
                      <div className="grid gap-1 sm:grid-cols-2">
                        {(registry?.blocks || []).map((b) => {
                          const checked = draftBlocks.includes(b.id);
                          return (
                            <label key={b.id} className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${checked ? 'border-cf-orange/60 bg-cf-orange/5 text-white' : 'border-white/10 bg-black/30 text-white/70'}`}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setDraftBlocks((cur) => {
                                    if (e.target.checked) return cur.includes(b.id) ? cur : [...cur, b.id];
                                    return cur.filter((x) => x !== b.id);
                                  });
                                }}
                                className="mt-0.5 accent-cf-orange"
                              />
                              <span>
                                <span className="font-semibold">{b.name}</span>
                                <span className="ml-1 text-white/40">{b.description}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    {metaError && <div className="mb-2 text-xs text-red-400">{metaError}</div>}
                    <button
                      disabled={savingMeta || !projectId}
                      onClick={async () => {
                        if (!projectId) return;
                        setSavingMeta(true); setMetaError(null);
                        try {
                          const res = await fetch(`/api/projects/${projectId}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ template_id: draftTemplate || null, blocks: draftBlocks }),
                          });
                          const j = await res.json().catch(() => ({}));
                          if (!res.ok) throw new Error(j?.error || `HTTP ${res.status}`);
                          const p = j.project || {};
                          setBuilderMeta((cur) => cur ? {
                            ...cur,
                            templateId: typeof p.template_id === 'string' ? p.template_id : null,
                            blocks: Array.isArray(p.blocks_json) ? p.blocks_json : [],
                          } : cur);
                          setEditingMeta(false);
                        } catch (err: any) {
                          setMetaError(err?.message || 'Erro ao salvar');
                        } finally {
                          setSavingMeta(false);
                        }
                      }}
                      className="rounded-full bg-cf-orange px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >{savingMeta ? 'Salvando…' : 'Salvar alterações'}</button>
                  </div>
                ) : (
                  <div className="flex items-center justify-end gap-2">
                    <button
                      disabled={rebuilding || !projectId}
                      onClick={async () => {
                        if (!projectId) return;
                        if (!confirm('Regenerar app a partir do contrato? Vai sobrescrever o HTML atual.')) return;
                        setRebuilding(true);
                        try {
                          const res = await fetch(`/api/projects/${projectId}/rebuild`, { method: 'POST' });
                          const j = await res.json().catch(() => ({}));
                          if (!res.ok) throw new Error(j?.error || `HTTP ${res.status}`);
                          if (j.html) setCurrentHtml(j.html);
                          setMessages((m) => [...m, { role: 'assistant', content: j.reply || '✅ App regenerado a partir do contrato.', html: j.html }]);
                          setTab('preview');
                        } catch (err: any) {
                          setMessages((m) => [...m, { role: 'assistant', content: '❌ ' + (err?.message || 'Erro ao regenerar') }]);
                        } finally {
                          setRebuilding(false);
                        }
                      }}
                      className="flex items-center gap-1.5 rounded-full border border-cf-orange/40 bg-cf-orange/10 px-3 py-1.5 text-xs text-cf-orange hover:bg-cf-orange/20 disabled:opacity-50"
                    ><RefreshCw className={`h-3 w-3 ${rebuilding ? 'animate-spin' : ''}`} /> {rebuilding ? 'Regenerando…' : 'Regenerar do contrato'}</button>
                    <button
                      onClick={() => {
                        setDraftTemplate(builderMeta.templateId || '');
                        setDraftBlocks([...builderMeta.blocks]);
                        setEditingMeta(true);
                        setMetaError(null);
                        if (!registry) {
                          fetch('/api/onboarding/schema')
                            .then((r) => r.json())
                            .then((j) => setRegistry({ templates: j?.templates || [], blocks: j?.blocks || [] }))
                            .catch(() => {});
                        }
                      }}
                      className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/80 hover:bg-white/10"
                    ><Pencil className="h-3 w-3" /> Editar template / blocos</button>
                    <button
                      onClick={() => {
                        const draft: EditorTable[] = (builderMeta.schemaTables || []).map((t) => ({
                          name: t.name,
                          label: t.label || t.name,
                          columns: (t.columns || []).map((c) => {
                            const isPk = c.type === 'serial' || c.type === 'bigserial' || c.name === 'id';
                            return {
                              name: c.name,
                              type: c.type,
                              pk: isPk,
                              nullable: !c.notNull && !isPk,
                              fkTable: c.references?.table || '',
                              fkColumn: c.references?.column || '',
                            };
                          }),
                        }));
                        setDraftTables(draft);
                        setEditingSchema(true);
                        setSchemaError(null);
                      }}
                      className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/80 hover:bg-white/10"
                    ><Database className="h-3 w-3" /> Editar schema</button>
                  </div>
                )}
                <div className="rounded-xl border border-white/10 bg-flow-panel p-4">
                  <div className="mb-2 text-xs uppercase tracking-wide text-white/50">Template</div>
                  <div className="text-sm font-semibold text-white">{builderMeta.templateId || '—'}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-flow-panel p-4">
                  <div className="mb-2 text-xs uppercase tracking-wide text-white/50">Blocos ({builderMeta.blocks.length})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {builderMeta.blocks.length === 0 ? (
                      <span className="text-sm text-white/40">Nenhum bloco</span>
                    ) : builderMeta.blocks.map((b) => (
                      <span key={b} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/80">{b}</span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-flow-panel p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="text-xs uppercase tracking-wide text-white/50">Tabelas ({editingSchema ? draftTables.length : builderMeta.schemaTables.length})</div>
                    {editingSchema && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setDraftTables((cur) => [
                              ...cur,
                              { name: `nova_tabela_${cur.length + 1}`, label: 'Nova tabela', columns: [
                                { name: 'id', type: 'serial', pk: true, nullable: false, fkTable: '', fkColumn: '' },
                              ] },
                            ]);
                          }}
                          className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/80 hover:bg-white/10"
                        ><Plus className="h-3 w-3" /> Tabela</button>
                        <button
                          onClick={() => { setEditingSchema(false); setSchemaError(null); }}
                          className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/70 hover:bg-white/10"
                        >Cancelar</button>
                        <button
                          disabled={savingSchema || !projectId}
                          onClick={async () => {
                            if (!projectId) return;
                            setSavingSchema(true); setSchemaError(null);
                            try {
                              const payload = {
                                schema_json: {
                                  tables: draftTables.map((t) => ({
                                    name: t.name.trim(),
                                    label: t.label.trim() || t.name.trim(),
                                    columns: t.columns.map((c) => {
                                      const out: any = {
                                        name: c.name.trim(),
                                        type: c.type.trim().toLowerCase(),
                                      };
                                      if (c.pk) out.pk = true;
                                      if (c.nullable && !c.pk) out.nullable = true;
                                      if (c.fkTable.trim() && c.fkColumn.trim()) {
                                        out.fk = { table: c.fkTable.trim(), column: c.fkColumn.trim() };
                                      }
                                      return out;
                                    }),
                                  })),
                                },
                              };
                              const res = await fetch(`/api/projects/${projectId}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(payload),
                              });
                              const j = await res.json().catch(() => ({}));
                              if (!res.ok) throw new Error(j?.error || `HTTP ${res.status}`);
                              const sj = j?.project?.schema_json && typeof j.project.schema_json === 'object' ? j.project.schema_json : null;
                              const newTables = Array.isArray(sj?.tables) ? sj.tables : [];
                              const newSql = typeof sj?.sql === 'string' ? sj.sql : '';
                              setBuilderMeta((cur) => cur ? { ...cur, schemaTables: newTables, schemaSql: newSql } : cur);
                              setEditingSchema(false);
                            } catch (err: any) {
                              setSchemaError(err?.message || 'Erro ao salvar');
                            } finally {
                              setSavingSchema(false);
                            }
                          }}
                          className="rounded-full bg-cf-orange px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                        >{savingSchema ? 'Salvando…' : 'Salvar schema'}</button>
                      </div>
                    )}
                  </div>
                  {schemaError && <div className="mb-2 text-xs text-red-400">{schemaError}</div>}
                  {editingSchema ? (
                    draftTables.length === 0 ? (
                      <div className="text-sm text-white/40">Nenhuma tabela. Clique em &quot;+ Tabela&quot; para começar.</div>
                    ) : (
                      <div className="space-y-3">
                        {draftTables.map((t, ti) => (
                          <div key={ti} className="rounded-lg border border-white/10 bg-black/30 p-3">
                            <div className="mb-2 flex items-center gap-2">
                              <input
                                value={t.name}
                                onChange={(e) => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, name: e.target.value } : x))}
                                placeholder="nome_tabela"
                                className="flex-1 rounded-md border border-white/10 bg-black/40 px-2 py-1 text-xs text-white placeholder-white/30 focus:border-cf-orange focus:outline-none"
                              />
                              <input
                                value={t.label}
                                onChange={(e) => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, label: e.target.value } : x))}
                                placeholder="Rótulo"
                                className="w-40 rounded-md border border-white/10 bg-black/40 px-2 py-1 text-xs text-white placeholder-white/30 focus:border-cf-orange focus:outline-none"
                              />
                              <button
                                onClick={() => {
                                  if (!confirm(`Excluir tabela "${t.name}"?`)) return;
                                  setDraftTables((cur) => cur.filter((_, i) => i !== ti));
                                }}
                                className="rounded-md border border-red-500/30 bg-red-500/10 p-1 text-red-400 hover:bg-red-500/20"
                                title="Excluir tabela"
                              ><Trash2 className="h-3 w-3" /></button>
                            </div>
                            <div className="space-y-1">
                              {t.columns.map((c, ci) => (
                                <div key={ci} className="flex flex-wrap items-center gap-1.5 rounded border border-white/5 bg-black/40 p-1.5 text-[11px]">
                                  <input
                                    value={c.name}
                                    onChange={(e) => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, columns: x.columns.map((y, j) => j === ci ? { ...y, name: e.target.value } : y) } : x))}
                                    placeholder="coluna"
                                    className="w-32 rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-white placeholder-white/30 focus:border-cf-orange focus:outline-none"
                                  />
                                  <select
                                    aria-label="Tipo da coluna"
                                    value={c.type}
                                    onChange={(e) => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, columns: x.columns.map((y, j) => j === ci ? { ...y, type: e.target.value } : y) } : x))}
                                    className="rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-white focus:border-cf-orange focus:outline-none"
                                  >
                                    {['serial','bigserial','integer','bigint','text','varchar','boolean','timestamp','timestamptz','date','jsonb','uuid','decimal','numeric'].map((opt) => (
                                      <option key={opt} value={opt}>{opt}</option>
                                    ))}
                                  </select>
                                  <label className="flex items-center gap-1 text-white/70">
                                    <input
                                      type="checkbox"
                                      checked={c.pk}
                                      onChange={(e) => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, columns: x.columns.map((y, j) => j === ci ? { ...y, pk: e.target.checked } : y) } : x))}
                                      className="accent-cf-orange"
                                    /> pk
                                  </label>
                                  <label className="flex items-center gap-1 text-white/70">
                                    <input
                                      type="checkbox"
                                      checked={c.nullable}
                                      disabled={c.pk}
                                      onChange={(e) => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, columns: x.columns.map((y, j) => j === ci ? { ...y, nullable: e.target.checked } : y) } : x))}
                                      className="accent-cf-orange disabled:opacity-30"
                                    /> null
                                  </label>
                                  <input
                                    value={c.fkTable}
                                    onChange={(e) => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, columns: x.columns.map((y, j) => j === ci ? { ...y, fkTable: e.target.value } : y) } : x))}
                                    placeholder="fk tabela"
                                    className="w-24 rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-white placeholder-white/30 focus:border-cf-orange focus:outline-none"
                                  />
                                  <input
                                    value={c.fkColumn}
                                    onChange={(e) => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, columns: x.columns.map((y, j) => j === ci ? { ...y, fkColumn: e.target.value } : y) } : x))}
                                    placeholder="fk coluna"
                                    className="w-24 rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-white placeholder-white/30 focus:border-cf-orange focus:outline-none"
                                  />
                                  <button
                                    onClick={() => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, columns: x.columns.filter((_, j) => j !== ci) } : x))}
                                    className="ml-auto rounded border border-red-500/30 bg-red-500/10 p-0.5 text-red-400 hover:bg-red-500/20"
                                    title="Remover coluna"
                                  ><Trash2 className="h-3 w-3" /></button>
                                </div>
                              ))}
                              <button
                                onClick={() => setDraftTables((cur) => cur.map((x, i) => i === ti ? { ...x, columns: [...x.columns, { name: 'nova_coluna', type: 'text', pk: false, nullable: true, fkTable: '', fkColumn: '' }] } : x))}
                                className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-white/70 hover:bg-white/10"
                              ><Plus className="h-3 w-3" /> Coluna</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : builderMeta.schemaTables.length === 0 ? (
                    <div className="text-sm text-white/40">Nenhuma tabela detectada</div>
                  ) : (
                    <div className="grid gap-2 md:grid-cols-2">
                      {builderMeta.schemaTables.map((t) => (
                        <div key={t.name} className="rounded-lg border border-white/5 bg-black/30 p-3">
                          <div className="mb-1 text-xs font-semibold text-white">{t.label || t.name} <span className="text-white/40">({t.name})</span></div>
                          <ul className="space-y-0.5 text-[11px] text-white/60">
                            {(t.columns || []).map((c) => (
                              <li key={c.name}>
                                <span className="text-white/80">{c.name}</span> <span className="text-white/40">{c.type}</span>
                                {c.references && <span className="ml-1 text-cf-orange/70">→ {c.references.table}.{c.references.column}</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {builderMeta.schemaSql && (
                  <div className="rounded-xl border border-white/10 bg-flow-panel p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <div className="text-xs uppercase tracking-wide text-white/50">SQL gerado</div>
                      <button
                        onClick={() => { navigator.clipboard.writeText(builderMeta.schemaSql).catch(() => {}); }}
                        className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-white/70 hover:bg-white/5"
                      ><Copy className="h-3 w-3" /> Copiar</button>
                    </div>
                    <pre className="overflow-auto rounded-lg bg-black/40 p-3 text-[11px] leading-relaxed text-white/80"><code>{builderMeta.schemaSql}</code></pre>
                  </div>
                )}
                <div className="rounded-xl border border-white/10 bg-flow-panel p-4">
                  <div className="mb-2 text-xs uppercase tracking-wide text-white/50">Atividade recente</div>
                  {activityLoading ? (
                    <div className="text-xs text-white/40">Carregando…</div>
                  ) : !activity || activity.length === 0 ? (
                    <div className="text-xs text-white/40">Nenhuma atividade registrada.</div>
                  ) : (
                    <ul className="divide-y divide-white/5 text-[11px]">
                      {activity.map((a) => (
                        <li key={a.id} className="flex items-center gap-3 py-1.5">
                          <span className={`inline-block h-1.5 w-1.5 rounded-full ${a.status === 'ok' ? 'bg-emerald-400' : 'bg-red-400'}`} />
                          <span className="w-32 shrink-0 text-white/50">{new Date(a.created_at).toLocaleString('pt-BR')}</span>
                          <span className="flex-1 truncate text-white/70">
                            {a.error ? <span className="text-red-400">{a.error}</span> : `${a.response_chars} chars`}
                            {a.tokens != null && <span className="ml-2 text-white/40">{a.tokens} tok</span>}
                          </span>
                          <span className="shrink-0 text-white/40">{a.latency_ms}ms</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-center text-white/40">
                <div>
                  <Database className="mx-auto mb-2 h-8 w-8" />
                  <p>Sem modelo de dados.</p>
                  <p className="text-xs">Crie o projeto pelo assistente guiado para gerar o schema.</p>
                </div>
              </div>
            )
          ) : !currentHtml ? (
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
              sandbox="allow-scripts allow-forms"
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
