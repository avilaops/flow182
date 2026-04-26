'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GitFork, Loader2, Copy, Check } from 'lucide-react';

export default function ShareActions({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  const router = useRouter();
  const [forking, setForking] = useState(false);
  const [copied, setCopied] = useState(false);

  const fork = async () => {
    if (!signedIn) {
      router.push(`/signin?next=/share/${slug}`);
      return;
    }
    setForking(true);
    try {
      const r = await fetch('/api/projects/fork', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
      });
      const j = await r.json();
      if (!r.ok || !j?.project?.id) {
        alert(j?.error || 'Falha ao forkar');
        setForking(false);
        return;
      }
      router.push(`/app?project=${j.project.id}`);
    } catch (e: any) {
      alert(e?.message || 'Erro');
      setForking(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        onClick={copyLink}
        className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1.5 text-[11px] text-white/80 hover:bg-white/10"
      >
        {copied ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3" />}
        {copied ? 'Copiado' : 'Copiar link'}
      </button>
      <button
        onClick={fork}
        disabled={forking}
        className="flex items-center gap-1 rounded-full bg-gradient-to-r from-flow-pink to-flow-orange px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-60"
      >
        {forking ? <Loader2 className="h-3 w-3 animate-spin" /> : <GitFork className="h-3 w-3" />}
        Forkar e editar
      </button>
      {!signedIn && (
        <Link
          href="/signup"
          className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-white/80 hover:bg-white/5"
        >Criar grátis</Link>
      )}
    </div>
  );
}
