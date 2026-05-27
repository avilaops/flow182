import 'server-only';
import { query } from '@/infra/db';
import { listTemplates } from '@/core/builder/templates';
import { listBlocks } from '@/core/builder/blocks';
import type { RagDoc } from './index';

/**
 * Busca lexical (sem embeddings). Suficiente para a fase atual da plataforma:
 *   - templates / blocos vivem em memória (módulos TS) → match por substring;
 *   - project_files vive no Postgres → match por ILIKE.
 *
 * Quando subir pgvector, criar `searchSemantic` ao lado e o orchestrator
 * troca via flag — interface (`RagDoc`) permanece igual.
 */

interface SearchOpts {
  sources?: RagDoc['source'][];
  limit: number;
  userId: number | null;
  projectId: number | null;
}

function scoreText(needle: string, haystack: string): number {
  if (!needle.trim()) return 0;
  const n = needle.toLowerCase();
  const h = haystack.toLowerCase();
  if (h.includes(n)) return 1;
  // overlap de tokens curtos
  const tokens = n.split(/\s+/).filter((t) => t.length >= 4);
  if (!tokens.length) return 0;
  const hits = tokens.filter((t) => h.includes(t)).length;
  return hits / tokens.length;
}

function snippet(text: string, max = 280): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, max) + '…';
}

export async function searchLexical(
  text: string,
  opts: SearchOpts
): Promise<RagDoc[]> {
  const wanted = new Set(opts.sources ?? ['template', 'block', 'project_file', 'rule']);
  const out: RagDoc[] = [];

  if (wanted.has('template')) {
    for (const t of listTemplates()) {
      const score = Math.max(
        scoreText(text, t.name),
        scoreText(text, t.short ?? ''),
        scoreText(text, t.longDescription ?? '')
      );
      if (score > 0) {
        out.push({
          id: `template:${t.id}`,
          source: 'template',
          title: t.name,
          excerpt: snippet(t.longDescription ?? t.short ?? t.name),
          score,
        });
      }
    }
  }

  if (wanted.has('block')) {
    for (const b of listBlocks()) {
      const score = Math.max(
        scoreText(text, b.name),
        scoreText(text, b.spec ?? '')
      );
      if (score > 0) {
        out.push({
          id: `block:${b.id}`,
          source: 'block',
          title: b.name,
          excerpt: snippet(b.spec ?? b.name),
          score,
        });
      }
    }
  }

  if (wanted.has('project_file') && opts.projectId) {
    const rows = await query<{
      id: number;
      path: string;
      content: string;
    }>(
      `SELECT id, path, content
         FROM project_files
        WHERE project_id = $1
          AND content ILIKE '%' || $2 || '%'
        ORDER BY updated_at DESC
        LIMIT $3`,
      [opts.projectId, text.slice(0, 80), opts.limit]
    );
    for (const r of rows) {
      out.push({
        id: `project_file:${r.id}`,
        source: 'project_file',
        title: r.path,
        excerpt: snippet(r.content),
        score: 0.5,
      });
    }
  }

  // rag_documents (regras arquiteturais + index persistente de templates/blocos).
  // Tabela pode não existir em ambientes legados → falha silenciosa.
  if (wanted.has('rule') || wanted.has('doc')) {
    try {
      const rows = await query<{
        id: number;
        source: string;
        source_id: string;
        title: string;
        body: string;
      }>(
        `SELECT id, source, source_id, title, body
           FROM rag_documents
          WHERE source IN ('rule','doc')
            AND (title ILIKE '%' || $1 || '%' OR body ILIKE '%' || $1 || '%')
          ORDER BY indexed_at DESC
          LIMIT $2`,
        [text.slice(0, 80), opts.limit]
      );
      for (const r of rows) {
        out.push({
          id: `${r.source}:${r.source_id}`,
          source: r.source as RagDoc['source'],
          title: r.title,
          excerpt: snippet(r.body),
          score: 0.4,
        });
      }
    } catch {
      // tabela ausente → ignora
    }
  }

  return out.sort((a, b) => b.score - a.score).slice(0, opts.limit);
}
