import 'server-only';
import type { EngineKind } from '@/engines/types';
import type { ProjectFile } from './types';

/**
 * Biblioteca de blocos reutilizáveis (Component Library).
 *
 * Política da arquitetura Flow182: a IA NÃO inventa blocos. Ela seleciona
 * dessa biblioteca e personaliza apenas conteúdo (textos, dados, cores).
 *
 * Cada bloco tem:
 *   - `spec`: descrição em pt-BR injetada no prompt da IA (legacy/HTML mode);
 *   - `engine`: capability layer alvo (web, 3d, gpu, …);
 *   - `files`: código base TSX/TS pronto para entrar na ProjectTree.
 *
 * Para adicionar novo bloco: crie aqui, dê um id estável, e referencie nos
 * templates (`templates.ts`).
 */

export type BlockCategory = 'ui' | 'backend' | 'infra';

export interface Block {
  id: string;
  name: string;
  category: BlockCategory;
  /** Descrição em português usada no prompt da IA. */
  spec: string;
  /** Engine alvo (default: 'web'). */
  engine?: EngineKind;
  /** Código base que entra na ProjectTree quando o bloco é selecionado. */
  files?: ProjectFile[];
}

export const BLOCKS: Record<string, Block> = {
  // ---------------------- UI ----------------------
  navbar: {
    id: 'navbar',
    name: 'Navbar',
    category: 'ui',
    engine: 'web',
    spec: 'Barra superior fixa com logo à esquerda, links centrais e botão CTA à direita. Glassmorphism, backdrop-blur, sticky top-0.',
    files: [
      {
        path: 'src/components/Navbar.tsx',
        language: 'tsx',
        content: `export function Navbar() {
  return (
    <nav className="sticky top-0 z-40 backdrop-blur bg-white/70 border-b border-slate-200">
      <div className="mx-auto max-w-6xl px-6 h-14 flex items-center justify-between">
        <span className="font-semibold">{{name}}</span>
        <button className="rounded-md bg-slate-900 text-white px-4 py-1.5 text-sm">
          Entrar
        </button>
      </div>
    </nav>
  );
}
`,
      },
    ],
  },
  sidebar: {
    id: 'sidebar',
    name: 'Sidebar',
    category: 'ui',
    engine: 'web',
    spec: 'Menu lateral fixo (240px) com logo no topo, ícones lucide + labels, item ativo destacado com gradiente, perfil do usuário no rodapé.',
    files: [
      {
        path: 'src/components/Sidebar.tsx',
        language: 'tsx',
        content: `import Link from 'next/link';

const items = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/items', label: 'Itens' },
  { href: '/settings', label: 'Configurações' },
];

export function Sidebar() {
  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 bg-slate-50 p-4">
      <div className="mb-6 text-sm font-semibold">{{name}}</div>
      <nav className="flex flex-col gap-1">
        {items.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            className="rounded-md px-3 py-2 text-sm hover:bg-slate-200"
          >
            {it.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
`,
      },
    ],
  },
  table: {
    id: 'table',
    name: 'Table',
    category: 'ui',
    engine: 'web',
    spec: 'Tabela responsiva com header sticky, zebra rows, ordenação por coluna (useState), paginação client-side e busca por texto.',
    files: [
      {
        path: 'src/components/DataTable.tsx',
        language: 'tsx',
        content: `import type { ReactNode } from 'react';

export interface Column<T> {
  key: keyof T;
  header: string;
  render?: (row: T) => ReactNode;
}

export function DataTable<T extends { id: string | number }>({
  rows,
  columns,
}: {
  rows: T[];
  columns: Column<T>[];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left">
          <tr>
            {columns.map((c) => (
              <th key={String(c.key)} className="px-4 py-2 font-medium">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r.id)} className="border-t border-slate-100">
              {columns.map((c) => (
                <td key={String(c.key)} className="px-4 py-2">
                  {c.render ? c.render(r) : String(r[c.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
`,
      },
    ],
  },
  modal: {
    id: 'modal',
    name: 'Modal',
    category: 'ui',
    engine: 'web',
    spec: 'Modal centralizado com overlay escuro, AnimatePresence (Framer Motion), botão close no canto, foco automático no primeiro input.',
  },
  form: {
    id: 'form',
    name: 'Form',
    category: 'ui',
    engine: 'web',
    spec: 'Formulário com labels, validação client-side, mensagens de erro inline em vermelho, botão primário com loading state.',
    files: [
      {
        path: 'src/components/Form.tsx',
        language: 'tsx',
        content: `'use client';
import { useState, type FormEvent, type ReactNode } from 'react';

export function Form({
  onSubmit,
  children,
  submitLabel = 'Salvar',
}: {
  onSubmit: (data: FormData) => Promise<void> | void;
  children: ReactNode;
  submitLabel?: string;
}) {
  const [loading, setLoading] = useState(false);
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit(new FormData(e.currentTarget));
    } finally {
      setLoading(false);
    }
  }
  return (
    <form onSubmit={handle} className="flex flex-col gap-4">
      {children}
      <button
        type="submit"
        disabled={loading}
        className="rounded-md bg-slate-900 text-white px-4 py-2 text-sm disabled:opacity-50"
      >
        {loading ? 'Salvando…' : submitLabel}
      </button>
    </form>
  );
}
`,
      },
    ],
  },

  // ---------------------- BACKEND ----------------------
  crud: {
    id: 'crud',
    name: 'CRUD generator',
    category: 'backend',
    spec: 'Operações Create / Read / Update / Delete com array em useState (mock). Cada item tem id, createdAt. Render reativo após cada ação.',
  },
  upload: {
    id: 'upload',
    name: 'Upload handler',
    category: 'backend',
    spec: 'Input file com drag-and-drop, preview do arquivo (FileReader para imagens), barra de progresso e validação de tamanho (max 5MB).',
  },
  webhook: {
    id: 'webhook',
    name: 'Webhook handler',
    category: 'backend',
    spec: 'Card explicando endpoint POST /webhook, exemplo de payload JSON, log dos últimos 5 eventos recebidos (mock) com timestamp.',
  },
  logs: {
    id: 'logs',
    name: 'Logs viewer',
    category: 'infra',
    spec: 'Console-like view com log entries (timestamp, level: info/warn/error, message), filtro por level, autoscroll opcional.',
  },

  // ---------------------- INFRA ----------------------
  auth: {
    id: 'auth',
    name: 'Auth (login/signup)',
    category: 'infra',
    engine: 'web',
    spec: 'Tela centralizada com card glass, tabs Login/Cadastro, campos email + senha, social buttons (Google/GitHub mock), link "esqueci senha".',
    files: [
      {
        path: 'src/app/signin/page.tsx',
        language: 'tsx',
        content: `export default function SignInPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Entrar em {{name}}</h1>
        <p className="mt-1 text-sm text-slate-500">{{purpose}}</p>
        <form className="mt-6 flex flex-col gap-3">
          <input
            type="email"
            name="email"
            placeholder="voce@empresa.com"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            name="password"
            placeholder="••••••••"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="mt-2 rounded-md bg-slate-900 text-white px-4 py-2 text-sm"
          >
            Entrar
          </button>
        </form>
      </div>
    </main>
  );
}
`,
      },
    ],
  },
};

export type BlockId = keyof typeof BLOCKS;

export function getBlock(id: string): Block | null {
  return BLOCKS[id] ?? null;
}

export function listBlocks(category?: BlockCategory): Block[] {
  const all = Object.values(BLOCKS);
  return category ? all.filter(b => b.category === category) : all;
}

/** Renderiza blocos como instruções markdown para injetar no prompt. */
export function renderBlocksForPrompt(ids: string[]): string {
  const items = ids
    .map(id => BLOCKS[id])
    .filter((b): b is Block => Boolean(b));
  if (!items.length) return '';
  return items
    .map(b => `- **${b.name}** (${b.id}): ${b.spec}`)
    .join('\n');
}
