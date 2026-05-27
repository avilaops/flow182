'use client';

import { useState } from 'react';
import FileTree, { type FileEntry } from '@/components/projects/FileTree';
import FileViewer from '@/components/projects/FileViewer';
import DeploymentsPanel from '@/components/projects/DeploymentsPanel';

export default function ProjectFilesClient({
  projectId,
  projectName,
  initialFiles,
}: {
  projectId: number;
  projectName: string;
  initialFiles: FileEntry[];
}) {
  const [files, setFiles] = useState<FileEntry[]>(initialFiles);
  const [selected, setSelected] = useState<FileEntry | null>(
    initialFiles[0] ?? null
  );
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    try {
      const r = await fetch(`/api/projects/${projectId}/files`);
      if (!r.ok) return;
      const j = (await r.json()) as { files: FileEntry[] };
      setFiles(j.files);
      if (selected && !j.files.find((f) => f.path === selected.path)) {
        setSelected(j.files[0] ?? null);
      }
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">{projectName}</h1>
          <p className="text-xs text-zinc-500">
            Projeto #{projectId} — {files.length} arquivo(s)
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={refreshing}
          className="px-3 py-1 text-xs rounded border border-zinc-800 text-zinc-300 hover:bg-zinc-900 disabled:opacity-50"
        >
          {refreshing ? '…' : 'Atualizar'}
        </button>
      </header>

      <div className="px-6 py-4">
        <DeploymentsPanel projectId={projectId} />
      </div>

      <div className="grid grid-cols-12 border-t border-zinc-800 h-[calc(100vh-220px)]">
        <aside className="col-span-3 border-r border-zinc-800 overflow-hidden">
          <FileTree
            files={files}
            selectedPath={selected?.path ?? null}
            onSelect={(f) => setSelected(f)}
          />
        </aside>
        <main className="col-span-9 overflow-hidden">
          <FileViewer projectId={projectId} path={selected?.path ?? null} />
        </main>
      </div>
    </div>
  );
}
