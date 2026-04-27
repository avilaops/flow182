'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  Plus, Search, Trash2, Globe, Lock, ArrowRight, Sparkles,
  FolderOpen, LogOut, Settings, CreditCard, Copy, Check,
  LayoutGrid, Database, AlertTriangle, Zap, TrendingUp, Eye,
  Archive, ArchiveRestore, Square, CheckSquare, X as XIcon,
  Download, Upload, Pencil,
} from 'lucide-react';
import type { SessionUser } from '@/modules/auth';
import { ToastProvider, useToast } from '@/components/ui/Toast';

const PLAN_CREDITS_TOTAL: Record<string, number> = {
  free: 50,
  pro: 1000,
  business: 5000,
};

const TEMPLATE_LABELS: Record<string, string> = {
  saas: 'SaaS',
  landing: 'Landing',
  internal: 'Internal',
};

type Project = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  status: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  archived_at?: string | null;
  template_id?: string | null;
  blocks_json?: string[] | null;
  schema_json?: { sql?: string; tables?: unknown[] } | null;
};

export default function DashboardClient(props: {
  user: SessionUser;
  initialProjects: Project[];
  isAdmin?: boolean;
  viewCounts?: Record<number, number>;
  viewMode?: 'active' | 'archived';
}) {
  return (
    <ToastProvider>
      <DashboardClientInner {...props} />
    </ToastProvider>
  );
}

function DashboardClientInner({
  user,
  initialProjects,
  isAdmin = false,
  viewCounts = {},
  viewMode = 'active',
}: {
  user: SessionUser;
  initialProjects: Project[];
  isAdmin?: boolean;
  viewCounts?: Record<number, number>;
  viewMode?: 'active' | 'archived';
}) {
  const { error: toastError, success: toastSuccess, info: toastInfo } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const SORT_KEYS = ['updated', 'created', 'name', 'views'] as const;
  type SortKey = (typeof SORT_KEYS)[number];
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [search, setSearch] = useState(() => searchParams?.get('q') ?? '');
  const [templateFilter, setTemplateFilter] = useState<string>(
    () => searchParams?.get('tpl') ?? 'all',
  );
  const [sortKey, setSortKey] = useState<SortKey>(() => {
    const raw = searchParams?.get('sort');
    return (SORT_KEYS as readonly string[]).includes(raw ?? '')
      ? (raw as SortKey)
      : 'updated';
  });
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Reflect search/filter/sort into the URL (debounced for the search
  // box so we don't push on every keystroke). Keeps unrelated query
  // params (e.g. ?view=archived) intact.
  useEffect(() => {
    const t = setTimeout(() => {
      const sp = new URLSearchParams(searchParams?.toString() ?? '');
      const q = search.trim();
      if (q) sp.set('q', q);
      else sp.delete('q');
      if (templateFilter && templateFilter !== 'all') sp.set('tpl', templateFilter);
      else sp.delete('tpl');
      if (sortKey && sortKey !== 'updated') sp.set('sort', sortKey);
      else sp.delete('sort');
      const qs = sp.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, templateFilter, sortKey, pathname]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = projects.filter((p) => {
      if (templateFilter !== 'all') {
        const tid = p.template_id || '';
        if (templateFilter === 'none' ? tid !== '' : tid !== templateFilter) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description?.toLowerCase().includes(q) ?? false)
      );
    });
    const sorted = [...base];
    switch (sortKey) {
      case 'name':
        sorted.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        break;
      case 'created':
        sorted.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
        break;
      case 'views':
        sorted.sort((a, b) => (viewCounts[b.id] ?? 0) - (viewCounts[a.id] ?? 0));
        break;
      case 'updated':
      default:
        sorted.sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at));
        break;
    }
    return sorted;
  }, [projects, search, templateFilter, sortKey, viewCounts]);

  const remove = async (id: number) => {
    if (!confirm('Excluir este app? Esta ação não pode ser desfeita.')) return;
    const r = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    if (r.ok) setProjects((ps) => ps.filter((p) => p.id !== id));
  };

  const duplicate = async (id: number) => {
    const r = await fetch(`/api/projects/${id}/duplicate`, { method: 'POST' });
    if (!r.ok) { toastError('Falha ao duplicar projeto'); return; }
    const j = await r.json().catch(() => ({}));
    if (j.project) setProjects((ps) => [j.project, ...ps]);
  };

  const importFromFile = async (file: File) => {
    if (file.size > 8 * 1024 * 1024) {
      toastError('Arquivo muito grande (limite: 8 MB).');
      return;
    }
    let payload: unknown;
    try {
      const text = await file.text();
      payload = JSON.parse(text);
    } catch {
      toastError('Arquivo inválido (não é JSON).');
      return;
    }
    const r = await fetch('/api/projects/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      toastError(`Falha ao importar: ${j.error || r.status}`);
      return;
    }
    const j = await r.json().catch(() => ({}));
    // Two response shapes:
    //   { project }              ← single flow182.project
    //   { imported, errors }     ← flow182.projects.bundle
    if (Array.isArray(j.imported)) {
      const newOnes = j.imported as Project[];
      if (newOnes.length && viewMode !== 'archived') {
        setProjects((ps) => [...newOnes, ...ps]);
      }
      const errCount = Array.isArray(j.errors) ? j.errors.length : 0;
      if (errCount > 0) {
        toastInfo(`Importados ${newOnes.length}, ${errCount} com erro.`);
      } else if (viewMode === 'archived') {
        toastSuccess(`${newOnes.length} projeto${newOnes.length === 1 ? '' : 's'} importado${newOnes.length === 1 ? '' : 's'}. Volte para "Ativos" para ver.`);
      }
      return;
    }
    if (j.project) {
      // New project always lands as active (is_public=false), so only show
      // it inline if we are in the active view; otherwise nudge the user.
      if (viewMode !== 'archived') setProjects((ps) => [j.project, ...ps]);
      else toastSuccess('Projeto importado. Volte para "Ativos" para vê-lo.');
    }
  };

  const toggleArchive = async (id: number, archive: boolean) => {
    const r = await fetch(`/api/projects/${id}/archive`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ archived: archive }),
    });
    if (!r.ok) {
      toastError(archive ? 'Falha ao arquivar' : 'Falha ao desarquivar');
      return;
    }
    // Either way, the project leaves the current view (active <-> archived).
    setProjects((ps) => ps.filter((p) => p.id !== id));
  };

  const toggleSelect = (id: number) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const clearSelection = () => setSelected(new Set());

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((p) => selected.has(p.id));
  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      // Drop only the filtered ids; keep any other (e.g. user changed search)
      setSelected((s) => {
        const next = new Set(s);
        for (const p of filtered) next.delete(p.id);
        return next;
      });
    } else {
      setSelected((s) => {
        const next = new Set(s);
        for (const p of filtered) next.add(p.id);
        return next;
      });
    }
  };

  const bulkArchive = async () => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    const archive = viewMode !== 'archived';
    setBulkBusy(true);
    try {
      const r = await fetch('/api/projects/bulk-archive', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids, archived: archive }),
      });
      if (!r.ok) {
        toastError(archive ? 'Falha ao arquivar em massa' : 'Falha ao desarquivar em massa');
        return;
      }
      const j = await r.json().catch(() => ({ count: 0 }));
      const removed = new Set(ids);
      setProjects((ps) => ps.filter((p) => !removed.has(p.id)));
      setSelected(new Set());
      if (typeof j.count === 'number' && j.count !== ids.length) {
        toastInfo(`${j.count} de ${ids.length} apps atualizados.`);
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const bulkExport = async () => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      const r = await fetch('/api/projects/bulk-export', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      if (!r.ok) {
        toastError('Falha ao exportar em massa');
        return;
      }
      // Filename comes from Content-Disposition; fall back to a sane default.
      const cd = r.headers.get('content-disposition') || '';
      const m = /filename="([^"]+)"/.exec(cd);
      const filename = m?.[1] || 'flow182-bundle.json';
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Revoke after the click to avoid leaking the object URL.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } finally {
      setBulkBusy(false);
    }
  };

  const bulkDelete = async () => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    const msg =
      ids.length === 1
        ? 'Excluir este app? Esta ação não pode ser desfeita.'
        : `Excluir ${ids.length} apps? Esta ação não pode ser desfeita.`;
    if (!confirm(msg)) return;
    setBulkBusy(true);
    try {
      const r = await fetch('/api/projects/bulk-delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      if (!r.ok) {
        toastError('Falha ao excluir em massa');
        return;
      }
      const j = await r.json().catch(() => ({ count: 0 }));
      const removed = new Set(ids);
      setProjects((ps) => ps.filter((p) => !removed.has(p.id)));
      setSelected(new Set());
      if (typeof j.count === 'number' && j.count !== ids.length) {
        toastInfo(`${j.count} de ${ids.length} apps excluídos.`);
      }
    } finally {
      setBulkBusy(false);
    }
  };

  // Keyboard shortcuts on the dashboard:
  //   Esc       → clear selection (also closes inline rename via its own onKeyDown)
  //   Ctrl/Cmd+A → select every project currently passing the filter
  //   Delete    → trigger bulk delete (uses the existing confirm() in bulkDelete)
  // Shortcuts are suppressed while the user is typing in an input/textarea/
  // contenteditable so they don't fight the search box or rename field.
  useEffect(() => {
    const isTyping = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (el.isContentEditable) return true;
      return false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selected.size > 0) {
          e.preventDefault();
          clearSelection();
        }
        return;
      }
      if (isTyping(e.target)) return;
      if (e.key === '/') {
        const el = searchInputRef.current;
        if (el) {
          e.preventDefault();
          el.focus();
          el.select();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
        if (filtered.length === 0) return;
        e.preventDefault();
        toggleSelectAllFiltered();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected.size > 0 && !bulkBusy) {
        e.preventDefault();
        void bulkDelete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, filtered, bulkBusy]);

  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const startRename = (p: Project) => {
    setRenamingId(p.id);
    setRenameValue(p.name);
  };
  const cancelRename = () => {
    setRenamingId(null);
    setRenameValue('');
  };
  const commitRename = async (p: Project) => {
    const next = renameValue.trim().slice(0, 120);
    setRenamingId(null);
    if (!next || next === p.name) return;
    // Optimistic update; revert on failure.
    setProjects((ps) =>
      ps.map((x) => (x.id === p.id ? { ...x, name: next } : x)),
    );
    const r = await fetch(`/api/projects/${p.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: next }),
    });
    if (!r.ok) {
      setProjects((ps) =>
        ps.map((x) => (x.id === p.id ? { ...x, name: p.name } : x)),
      );
      const j = await r.json().catch(() => ({}));
      toastError(`Falha ao renomear${j.error ? `: ${j.error}` : ''}`);
    }
  };

  const togglePublic = async (p: Project) => {
    const next = !p.is_public;
    // Optimistic update; revert on failure.
    setProjects((ps) =>
      ps.map((x) => (x.id === p.id ? { ...x, is_public: next } : x)),
    );
    const r = await fetch(`/api/projects/${p.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ is_public: next }),
    });
    if (!r.ok) {
      setProjects((ps) =>
        ps.map((x) => (x.id === p.id ? { ...x, is_public: !next } : x)),
      );
      const j = await r.json().catch(() => ({}));
      toastError(`Falha ao alterar visibilidade${j.error ? `: ${j.error}` : ''}`);
    }
  };

  const copyLink = async (slug: string, id: number) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/share/${slug}`);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {}
  };

  const logout = async () => {
    await fetch('/api/auth/signout', { method: 'POST' });
    router.push('/');
  };

  // Drag-and-drop import. Dragging a .json file anywhere over the dashboard
  // surfaces a full-screen overlay; dropping it pipes the file through the
  // same importFromFile() handler used by the toolbar Upload button, so the
  // /api/projects/import contract (single project or bundle) is unchanged.
  const [dragOver, setDragOver] = useState(false);
  const dragDepthRef = useRef(0);
  const isFileDrag = (e: React.DragEvent) => {
    const t = e.dataTransfer?.types;
    if (!t) return false;
    // DataTransferItemList exposes 'Files' when files are being dragged
    // from the OS; in some browsers types is a DOMStringList.
    for (let i = 0; i < t.length; i++) {
      if (t[i] === 'Files') return true;
    }
    return false;
  };
  const onDragEnter = (e: React.DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDragOver(true);
  };
  const onDragOver = (e: React.DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  };
  const onDragLeave = (e: React.DragEvent) => {
    if (!isFileDrag(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragOver(false);
  };
  const onDrop = async (e: React.DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragOver(false);
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (!files.length) return;
    const json = files.find((f) => /\.json$/i.test(f.name) || f.type === 'application/json');
    if (!json) {
      toastError('Arraste um arquivo .json exportado do Flow 182.');
      return;
    }
    await importFromFile(json);
  };

  return (
    <div
      className="min-h-screen bg-flow-bg text-white"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="aurora pointer-events-none fixed inset-0 -z-10 opacity-50" />
      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-flow-bg/80 backdrop-blur-sm">
          <div className="rounded-3xl border-2 border-dashed border-flow-pink/60 bg-white/5 px-10 py-8 text-center">
            <Upload className="mx-auto mb-3 h-8 w-8 text-flow-pink" />
            <p className="text-lg font-semibold">Solte para importar</p>
            <p className="mt-1 text-sm text-white/60">.json do Flow 182 (projeto ou bundle)</p>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-20 border-b border-white/10 bg-flow-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <Logo size={26} />
            <span className="gradient-text text-lg">Flow 182</span>
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            {isAdmin && (
              <Link
                href="/dashboard/admin/funnel"
                className="hidden items-center gap-1.5 rounded-full bg-flow-pink/10 px-3 py-1.5 text-flow-pink hover:bg-flow-pink/20 sm:flex"
                title="Admin: funil & métricas"
              >
                <TrendingUp className="h-4 w-4" /> Admin
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/dashboard/admin/top-apps"
                className="hidden items-center gap-1.5 rounded-full bg-flow-pink/10 px-3 py-1.5 text-flow-pink hover:bg-flow-pink/20 sm:flex"
                title="Admin: top apps por views"
              >
                <Eye className="h-4 w-4" /> Top apps
              </Link>
            )}
            <Link
              href="/dashboard/billing"
              className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-white/70 hover:bg-white/5 hover:text-white sm:flex"
            >
              <CreditCard className="h-4 w-4" /> Cobrança
            </Link>
            <Link
              href="/settings"
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-white/70 hover:bg-white/5 hover:text-white"
            >
              <Settings className="h-4 w-4" /> Conta
            </Link>
            <span className="rounded-full bg-white/5 px-3 py-1.5 text-xs">
              {user.credits} créditos
            </span>
            <button
              onClick={logout}
              className="rounded-full p-2 text-white/70 hover:bg-white/5 hover:text-white"
              title="Sair"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <CreditNudge user={user} />
        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold">
              Olá, <span className="gradient-text">{user.name || 'builder'}</span> 👋
            </h1>
            <p className="mt-1 text-sm text-white/60">
              {viewMode === 'archived'
                ? `${projects.length} app${projects.length === 1 ? '' : 's'} arquivado${projects.length === 1 ? '' : 's'}.`
                : projects.length === 0
                ? 'Comece criando seu primeiro app.'
                : `Você tem ${projects.length} app${projects.length === 1 ? '' : 's'}.`}
            </p>
            <div className="mt-3 inline-flex rounded-full border border-white/10 bg-white/5 p-1 text-xs">
              <Link
                href="/dashboard"
                className={`rounded-full px-3 py-1 transition ${viewMode === 'active' ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white'}`}
              >
                Ativos
              </Link>
              <Link
                href="/dashboard?archived=1"
                className={`flex items-center gap-1 rounded-full px-3 py-1 transition ${viewMode === 'archived' ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white'}`}
              >
                <Archive className="h-3 w-3" /> Arquivados
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-gradient-to-r from-flow-pink/20 via-flow-purple/20 to-flow-orange/20 px-4 py-2 text-sm font-medium text-white hover:border-white/30"
            >
              <Sparkles className="h-4 w-4" /> Assistente guiado
            </Link>
            <label
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 hover:text-white"
              title="Importar projeto exportado"
            >
              <Upload className="h-4 w-4" /> Importar
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) await importFromFile(file);
                }}
              />
            </label>
            <Link
              href="/app"
              className="btn-primary inline-flex items-center gap-2"
            >
              <Plus className="h-4 w-4" /> Novo app
            </Link>
          </div>
        </div>

        {projects.length > 0 && (
          <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                ref={searchInputRef}
                aria-label="Buscar apps"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar apps... (atalho: /)"
                className="w-full rounded-2xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-3 text-sm outline-none placeholder:text-white/40 focus:border-white/20"
              />
            </div>
            <div className="flex flex-wrap gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'saas', label: 'SaaS' },
                { id: 'landing', label: 'Landing' },
                { id: 'internal', label: 'Internal' },
                { id: 'none', label: 'Sem template' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setTemplateFilter(opt.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${templateFilter === opt.id ? 'bg-cf-orange text-white' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}
                >{opt.label}</button>
              ))}
            </div>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/70 outline-none transition hover:border-white/20 hover:text-white focus:border-white/20"
              title="Ordenar por"
            >
              <option value="updated">Atualizado recente</option>
              <option value="created">Criado recente</option>
              <option value="name">Nome (A-Z)</option>
              <option value="views">Mais vistos</option>
            </select>
            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/70 transition hover:border-white/20 hover:text-white disabled:opacity-40"
              title={allFilteredSelected ? 'Limpar seleção visível' : 'Selecionar todos os apps visíveis'}
            >
              {allFilteredSelected ? (
                <>
                  <CheckSquare className="h-3.5 w-3.5 text-flow-pink" /> Tudo selecionado
                </>
              ) : (
                <>
                  <Square className="h-3.5 w-3.5" /> Selecionar todos
                </>
              )}
            </button>
          </div>
        )}

        {projects.length === 0 ? (
          <EmptyState />
        ) : filtered.length === 0 ? (
          <div className="card mx-auto max-w-md rounded-2xl px-6 py-10 text-center text-sm text-white/60">
            Nenhum app encontrado para “{search}”.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const isSelected = selected.has(p.id);
              return (
              <article
                key={p.id}
                className={`card group relative flex flex-col rounded-2xl p-5 transition ${isSelected ? 'border-flow-pink/60 ring-1 ring-flow-pink/40' : 'hover:border-white/20'}`}
              >
                <button
                  type="button"
                  onClick={() => toggleSelect(p.id)}
                  className={`absolute left-3 top-3 z-10 rounded p-1 text-white/50 transition hover:bg-white/10 hover:text-white ${isSelected || selected.size > 0 ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                  title={isSelected ? 'Desmarcar' : 'Selecionar'}
                  aria-pressed={isSelected ? 'true' : 'false'}
                >
                  {isSelected ? (
                    <CheckSquare className="h-4 w-4 text-flow-pink" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                </button>
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-flow-pink to-flow-purple">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div className="flex items-center gap-1">
                    {p.is_public ? (
                      <>
                        <button
                          onClick={() => copyLink(p.slug, p.id)}
                          className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1 text-[10px] text-flow-pink hover:bg-white/10"
                          title="Copiar link público"
                        >
                          {copiedId === p.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Globe className="h-3 w-3" />
                          )}
                          {copiedId === p.id ? 'Copiado' : 'Público'}
                        </button>
                        <button
                          onClick={() => togglePublic(p)}
                          className="rounded-full p-1.5 text-white/40 opacity-0 transition hover:bg-white/10 hover:text-white group-hover:opacity-100"
                          title="Tornar privado"
                        >
                          <Lock className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => togglePublic(p)}
                        className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1 text-[10px] text-white/50 transition hover:bg-white/10 hover:text-flow-pink"
                        title="Tornar público"
                      >
                        <Lock className="h-3 w-3" /> Privado
                      </button>
                    )}
                    <button
                      onClick={() => duplicate(p.id)}
                      className="rounded-full p-1.5 text-white/40 opacity-0 transition hover:bg-white/10 hover:text-cf-orange group-hover:opacity-100"
                      title="Duplicar"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <a
                      href={`/api/projects/${p.id}/export`}
                      className="rounded-full p-1.5 text-white/40 opacity-0 transition hover:bg-white/10 hover:text-flow-pink group-hover:opacity-100"
                      title="Exportar (JSON)"
                      download
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => startRename(p)}
                      className="rounded-full p-1.5 text-white/40 opacity-0 transition hover:bg-white/10 hover:text-flow-pink group-hover:opacity-100"
                      title="Renomear"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => toggleArchive(p.id, viewMode !== 'archived')}
                      className="rounded-full p-1.5 text-white/40 opacity-0 transition hover:bg-white/10 hover:text-flow-purple group-hover:opacity-100"
                      title={viewMode === 'archived' ? 'Desarquivar' : 'Arquivar'}
                    >
                      {viewMode === 'archived' ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => remove(p.id)}
                      className="rounded-full p-1.5 text-white/40 opacity-0 transition hover:bg-white/10 hover:text-red-400 group-hover:opacity-100"
                      title="Excluir"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <Link href={`/app?project=${p.id}`} className="flex-1">
                  {renamingId === p.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onClick={(e) => e.preventDefault()}
                      onBlur={() => commitRename(p)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          (e.currentTarget as HTMLInputElement).blur();
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          cancelRename();
                        }
                      }}
                      maxLength={120}
                      placeholder="Nome do app"
                      className="mb-1 w-full rounded border border-white/20 bg-white/5 px-2 py-0.5 font-semibold text-white outline-none focus:border-flow-pink"
                    />
                  ) : (
                    <h3 className="mb-1 line-clamp-1 font-semibold">{p.name}</h3>
                  )}
                  {p.description && (
                    <p className="line-clamp-2 text-xs text-white/50">{p.description}</p>
                  )}
                  {(p.template_id || (p.blocks_json && p.blocks_json.length) || (p.schema_json?.tables && p.schema_json.tables.length)) && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {p.template_id && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-cf-orange/10 px-2 py-0.5 text-[10px] font-semibold text-cf-orange">
                          {TEMPLATE_LABELS[p.template_id] || p.template_id}
                        </span>
                      )}
                      {p.blocks_json && p.blocks_json.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-white/60">
                          <LayoutGrid className="h-2.5 w-2.5" /> {p.blocks_json.length} blocos
                        </span>
                      )}
                      {p.schema_json?.tables && Array.isArray(p.schema_json.tables) && p.schema_json.tables.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-white/60">
                          <Database className="h-2.5 w-2.5" /> {p.schema_json.tables.length} tabelas
                        </span>
                      )}
                    </div>
                  )}
                </Link>
                <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3 text-[11px] text-white/40">
                  <div className="flex items-center gap-2">
                    {p.archived_at ? (
                      <span
                        className="flex items-center gap-1 text-white/50"
                        title={`Arquivado em ${new Date(p.archived_at).toLocaleString('pt-BR')}`}
                      >
                        <Archive className="h-3 w-3" />
                        {new Date(p.archived_at).toLocaleDateString('pt-BR')}
                      </span>
                    ) : (
                      <span title={`Atualizado em ${new Date(p.updated_at).toLocaleString('pt-BR')}`}>
                        {new Date(p.updated_at).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                    {p.is_public && (viewCounts[p.id] ?? 0) > 0 && (
                      <span
                        className="flex items-center gap-1 text-white/50"
                        title={`${viewCounts[p.id]} visualizações nos últimos 30 dias`}
                      >
                        <Eye className="h-3 w-3" />
                        {viewCounts[p.id]}
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/app?project=${p.id}`}
                    className="flex items-center gap-1 text-white/60 hover:text-white"
                  >
                    Abrir <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </main>

      {selected.size > 0 && (
        <div
          className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 bg-black/70 px-5 py-3 backdrop-blur-md shadow-xl"
          role="region"
          aria-label="Ações em massa"
        >
          <span className="text-sm text-white/80">
            {selected.size} {selected.size === 1 ? 'selecionado' : 'selecionados'}
          </span>
          <button
            type="button"
            onClick={bulkArchive}
            disabled={bulkBusy}
            className="flex items-center gap-1.5 rounded-full bg-flow-pink/20 px-4 py-1.5 text-sm text-flow-pink transition hover:bg-flow-pink/30 disabled:opacity-50"
          >
            {viewMode === 'archived' ? (
              <>
                <ArchiveRestore className="h-4 w-4" /> Desarquivar
              </>
            ) : (
              <>
                <Archive className="h-4 w-4" /> Arquivar
              </>
            )}
          </button>
          <button
            type="button"
            onClick={bulkExport}
            disabled={bulkBusy}
            className="flex items-center gap-1.5 rounded-full bg-flow-purple/20 px-4 py-1.5 text-sm text-flow-purple transition hover:bg-flow-purple/30 disabled:opacity-50"
            title="Exportar selecionados (JSON)"
          >
            <Download className="h-4 w-4" /> Exportar
          </button>
          <button
            type="button"
            onClick={bulkDelete}
            disabled={bulkBusy}
            className="flex items-center gap-1.5 rounded-full bg-red-500/20 px-4 py-1.5 text-sm text-red-300 transition hover:bg-red-500/30 disabled:opacity-50"
            title="Excluir selecionados"
          >
            <Trash2 className="h-4 w-4" /> Excluir
          </button>
          <button
            type="button"
            onClick={clearSelection}
            disabled={bulkBusy}
            className="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <XIcon className="h-4 w-4" /> Limpar
          </button>
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="card mx-auto max-w-2xl rounded-3xl p-10 text-center">
      <div className="mx-auto mb-6 inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-flow-pink via-flow-orange to-flow-purple">
        <FolderOpen className="h-7 w-7" />
      </div>
      <h2 className="mb-2 text-2xl font-bold">Vamos criar seu primeiro app</h2>
      <p className="mb-6 text-sm text-white/60">
        Descreva uma ideia em português, deixe a IA construir e itere por chat.
      </p>
      <Link href="/onboarding" className="btn-primary inline-flex items-center gap-2">
        <Sparkles className="h-4 w-4" /> Criar agora
      </Link>
    </div>
  );
}

function CreditNudge({ user }: { user: SessionUser }) {
  const total = PLAN_CREDITS_TOTAL[user.plan] ?? 50;
  const remaining = Math.max(0, user.credits ?? 0);
  const percentRemaining = total > 0 ? (remaining / total) * 100 : 0;

  if (percentRemaining > 20) return null;

  const exhausted = remaining <= 0;
  const planLabel = user.plan === 'free' ? 'Free' : user.plan === 'pro' ? 'Pro' : 'Business';

  if (exhausted) {
    return (
      <div className="mb-6 flex flex-col items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-400" />
          <div>
            <p className="font-semibold text-red-200">Créditos esgotados</p>
            <p className="text-sm text-red-200/80">
              Você usou todas as {total} mensagens IA do plano {planLabel} este ciclo.
              Faça upgrade para continuar gerando apps.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/billing"
          className="inline-flex items-center gap-2 rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
        >
          Fazer upgrade <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mb-6 flex flex-col items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Zap className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-400" />
        <div>
          <p className="font-semibold text-amber-200">
            {remaining} {remaining === 1 ? 'mensagem restante' : 'mensagens restantes'}
          </p>
          <p className="text-sm text-amber-200/80">
            Você está no final do ciclo do plano {planLabel}. Considere fazer upgrade
            para não interromper seus builds.
          </p>
        </div>
      </div>
      <Link
        href="/dashboard/billing"
        className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/20 px-4 py-2 text-sm font-medium text-amber-100 hover:bg-amber-500/30"
      >
        Ver planos <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id="lgDash" x1="0" y1="0" x2="32" y2="32">
          <stop offset="0%" stopColor="#FF3D7F" />
          <stop offset="50%" stopColor="#FF7847" />
          <stop offset="100%" stopColor="#7B5CFF" />
        </linearGradient>
      </defs>
      <path
        d="M16 2c2 6 6 10 12 12-6 2-10 6-12 12-2-6-6-10-12-12 6-2 10-6 12-12z"
        fill="url(#lgDash)"
      />
    </svg>
  );
}
