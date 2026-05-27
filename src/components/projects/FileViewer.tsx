'use client';

import { useEffect, useState } from 'react';

export default function FileViewer({
  projectId,
  path,
}: {
  projectId: number;
  path: string | null;
}) {
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!path) {
      setContent(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(
      `/api/projects/${projectId}/files/content?path=${encodeURIComponent(path)}`
    )
      .then(async (r) => {
        if (!r.ok) throw new Error(`http ${r.status}`);
        const j = (await r.json()) as { content: string };
        if (!cancelled) setContent(j.content);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'erro');
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [projectId, path]);

  if (!path) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
        Selecione um arquivo na árvore.
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="px-3 py-2 border-b border-zinc-800 text-xs font-mono text-zinc-400">
        {path}
      </div>
      <div className="flex-1 overflow-auto">
        {loading && <div className="p-4 text-sm text-zinc-500">Carregando…</div>}
        {error && <div className="p-4 text-sm text-red-400">Erro: {error}</div>}
        {content !== null && !loading && !error && (
          <pre className="p-4 text-xs text-zinc-200 whitespace-pre-wrap break-words">
            <code>{content}</code>
          </pre>
        )}
      </div>
    </div>
  );
}
