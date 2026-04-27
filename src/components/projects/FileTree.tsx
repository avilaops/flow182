'use client';

import { useMemo, useState } from 'react';

export type FileEntry = {
  id: number;
  path: string;
  language: string | null;
};

type TreeNode = {
  name: string;
  path: string;
  children: Map<string, TreeNode>;
  file?: FileEntry;
};

function buildTree(files: FileEntry[]): TreeNode {
  const root: TreeNode = { name: '', path: '', children: new Map() };
  for (const f of files) {
    const parts = f.path.split('/');
    let cur = root;
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      const isLeaf = i === parts.length - 1;
      const childPath = parts.slice(0, i + 1).join('/');
      let child = cur.children.get(seg);
      if (!child) {
        child = { name: seg, path: childPath, children: new Map() };
        cur.children.set(seg, child);
      }
      if (isLeaf) child.file = f;
      cur = child;
    }
  }
  return root;
}

function NodeView({
  node,
  depth,
  selectedPath,
  onSelect,
}: {
  node: TreeNode;
  depth: number;
  selectedPath: string | null;
  onSelect: (f: FileEntry) => void;
}) {
  const entries = Array.from(node.children.values()).sort((a, b) => {
    const aDir = a.children.size > 0 ? 0 : 1;
    const bDir = b.children.size > 0 ? 0 : 1;
    if (aDir !== bDir) return aDir - bDir;
    return a.name.localeCompare(b.name);
  });
  return (
    <ul className="text-sm">
      {entries.map((e) => {
        const isFolder = e.children.size > 0;
        const isSelected = e.file && selectedPath === e.file.path;
        return (
          <li key={e.path}>
            <button
              type="button"
              disabled={isFolder}
              onClick={() => e.file && onSelect(e.file)}
              className={`block w-full text-left px-2 py-0.5 rounded hover:bg-zinc-800 ${
                isSelected ? 'bg-zinc-800 text-white' : 'text-zinc-300'
              } ${isFolder ? 'cursor-default font-medium text-zinc-200' : ''}`}
              style={{ paddingLeft: 8 + depth * 12 }}
            >
              {isFolder ? '📁 ' : '📄 '}
              {e.name}
            </button>
            {isFolder && (
              <NodeView
                node={e}
                depth={depth + 1}
                selectedPath={selectedPath}
                onSelect={onSelect}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function FileTree({
  files,
  selectedPath,
  onSelect,
}: {
  files: FileEntry[];
  selectedPath: string | null;
  onSelect: (f: FileEntry) => void;
}) {
  const tree = useMemo(() => buildTree(files), [files]);
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    if (!query.trim()) return tree;
    const filteredFiles = files.filter((f) =>
      f.path.toLowerCase().includes(query.toLowerCase())
    );
    return buildTree(filteredFiles);
  }, [files, query, tree]);
  return (
    <div className="flex flex-col h-full">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filtrar..."
        className="m-2 px-2 py-1 text-sm bg-zinc-900 border border-zinc-800 rounded text-zinc-200"
      />
      <div className="overflow-auto flex-1">
        <NodeView
          node={filtered}
          depth={0}
          selectedPath={selectedPath}
          onSelect={onSelect}
        />
      </div>
    </div>
  );
}
