'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Github, Plug, Unplug, ExternalLink, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import Button from '@/components/ui/Button';

type GitHubInfo = {
  login: string | null;
  scopes: string | null;
  connected_at: string;
  avatar_url: string | null;
};

export default function IntegrationsClient({
  github,
  flash,
}: {
  github: GitHubInfo | null;
  flash: { connected: string | null; error: string | null };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [repo, setRepo] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  async function disconnect() {
    if (!confirm('Desconectar GitHub? Tokens armazenados serão removidos.')) return;
    setBusy('disconnect');
    try {
      await fetch('/api/integrations/github', { method: 'DELETE' });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function testCreateIssue(e: React.FormEvent) {
    e.preventDefault();
    setBusy('issue');
    setTestResult(null);
    try {
      const res = await fetch('/api/integrations/github/actions/create-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo, title, body }),
      });
      const j = await res.json();
      if (res.ok) {
        setTestResult({ ok: true, msg: `Issue #${j.issue.number} criada: ${j.issue.html_url}` });
        setTitle('');
        setBody('');
      } else {
        setTestResult({ ok: false, msg: j.error || `HTTP ${res.status}` });
      }
    } catch (err: any) {
      setTestResult({ ok: false, msg: err?.message || 'erro' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-h-screen bg-flow-dark text-white">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <Link
          href="/settings"
          className="mb-6 inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar para configurações
        </Link>

        <h1 className="mb-1 text-3xl font-bold">Integrações</h1>
        <p className="mb-8 text-sm text-white/60">
          Conecte serviços externos para usar como triggers e actions nos seus apps.
        </p>

        {flash.connected === 'github' && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>GitHub conectado com sucesso.</span>
          </div>
        )}
        {flash.error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Falha ao conectar: {flash.error}</span>
          </div>
        )}

        {/* GitHub card */}
        <div className="card rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/5">
              <Github className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">GitHub</h2>
                  <p className="text-xs text-white/50">
                    Receba eventos (push, PR) e dispare ações (criar issue, comentar).
                  </p>
                </div>
                {github ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={disconnect}
                    disabled={busy === 'disconnect'}
                    leftIcon={busy === 'disconnect' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unplug className="h-4 w-4" />}
                  >
                    Desconectar
                  </Button>
                ) : (
                  <a href="/api/integrations/github/connect">
                    <Button size="sm" leftIcon={<Plug className="h-4 w-4" />}>
                      Conectar GitHub
                    </Button>
                  </a>
                )}
              </div>

              {github && (
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2 text-xs">
                  {github.avatar_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={github.avatar_url} alt="" className="h-8 w-8 rounded-full" />
                  )}
                  <div className="flex-1">
                    <div className="font-medium text-white">@{github.login}</div>
                    <div className="text-white/40">
                      Escopos: {github.scopes || '—'} · conectado em{' '}
                      {new Date(github.connected_at).toLocaleString('pt-BR')}
                    </div>
                  </div>
                  <a
                    href={`https://github.com/${github.login}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir perfil no GitHub"
                    aria-label="Abrir perfil no GitHub"
                    className="text-white/40 hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>

          {github && (
            <form onSubmit={testCreateIssue} className="mt-6 space-y-3 border-t border-white/5 pt-5">
              <h3 className="text-sm font-semibold text-white/80">Testar action: criar issue</h3>
              <input
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="owner/repo"
                required
                pattern="[\w.\-]+/[\w.\-]+"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/20"
              />
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Título da issue"
                required
                maxLength={256}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/20"
              />
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Descrição (opcional)"
                rows={3}
                maxLength={10000}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/20"
              />
              <div className="flex items-center justify-between gap-3">
                <Button
                  type="submit"
                  size="sm"
                  loading={busy === 'issue'}
                  disabled={!repo || !title}
                >
                  Criar issue
                </Button>
                {testResult && (
                  <span className={`text-xs ${testResult.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                    {testResult.msg}
                  </span>
                )}
              </div>
            </form>
          )}
        </div>

        <p className="mt-8 text-xs text-white/40">
          Webhook URL para configurar no GitHub:{' '}
          <code className="rounded bg-white/5 px-1.5 py-0.5">
            {(typeof window !== 'undefined' ? window.location.origin : '')}/api/integrations/github/webhook
          </code>
        </p>
      </div>
    </div>
  );
}
