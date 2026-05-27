import 'server-only';
import { query } from '@/infra/db';
import { listTemplates } from '@/core/builder/templates';
import { listBlocks } from '@/core/builder/blocks';

/**
 * Indexador RAG — popula `rag_documents` a partir de fontes canônicas
 * (templates, blocos e regras arquiteturais). Idempotente via UPSERT em
 * (source, source_id). Usado em bootstrap / setup.
 */

export interface IndexStats {
  templates: number;
  blocks: number;
  rules: number;
}

const ARCHITECTURE_RULES: { id: string; title: string; body: string }[] = [
  {
    id: 'no-cdn',
    title: 'Sem CDN',
    body: 'Apps gerados nunca devem incluir scripts via CDN. Toda dependência deve estar declarada em package.json e bundlada.',
  },
  {
    id: 'nextjs-ts',
    title: 'Stack canônica Next.js + TypeScript',
    body: 'Templates usam Next.js 14 App Router com TypeScript estrito. Componentes em src/components, páginas em src/app.',
  },
  {
    id: 'modular-output',
    title: 'Saída modular',
    body: 'A saída do builder é uma árvore de arquivos modular (ProjectTree). Não gerar HTML standalone.',
  },
  {
    id: 'capability-engines',
    title: 'Capability layer por engine',
    body: 'Toda geração passa por um EngineAdapter (web, 3d, gpu, unity, unreal). Lógica de engine não vaza para o orchestrator.',
  },
  {
    id: 'mcp-actions',
    title: 'Ações apenas via MCP',
    body: 'Mutações de estado (criar projeto, criar/editar/excluir arquivos, deploy) só ocorrem via executeAction. Cada ação é registrada em `actions`.',
  },
];

async function upsertDoc(
  source: string,
  sourceId: string,
  title: string,
  body: string
): Promise<void> {
  await query(
    `INSERT INTO rag_documents (source, source_id, title, body, indexed_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (source, source_id)
     DO UPDATE SET title = EXCLUDED.title,
                   body = EXCLUDED.body,
                   indexed_at = NOW()`,
    [source, sourceId, title, body]
  );
}

export async function indexBuiltins(): Promise<IndexStats> {
  let templates = 0;
  for (const t of listTemplates()) {
    const body = [t.short, t.longDescription, `Blocos default: ${t.defaultBlocks.join(', ')}`]
      .filter(Boolean)
      .join('\n\n');
    await upsertDoc('template', t.id, t.name, body);
    templates++;
  }

  let blocks = 0;
  for (const b of listBlocks()) {
    const body = [
      b.spec ?? '',
      `Categoria: ${b.category}`,
      `Engine: ${b.engine ?? 'web'}`,
    ].join('\n');
    await upsertDoc('block', b.id, b.name, body);
    blocks++;
  }

  let rules = 0;
  for (const r of ARCHITECTURE_RULES) {
    await upsertDoc('rule', r.id, r.title, r.body);
    rules++;
  }

  return { templates, blocks, rules };
}
