import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  getProject,
  updateProject,
  deleteProject,
  listMessages,
  getLatestHtml,
} from '@/lib/projects';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import { getBlock } from '@/lib/builder/blocks';
import { getTemplate } from '@/lib/builder/templates';
import { renderSql, type SchemaTable, type SchemaColumn } from '@/lib/builder/schema-generator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseId(idStr: string): number | null {
  const n = Number(idStr);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const SNAKE_CASE = /^[a-z][a-z0-9_]*$/;
const ALLOWED_TYPES = new Set([
  'text', 'varchar', 'integer', 'bigint', 'boolean',
  'timestamp', 'timestamptz', 'date', 'jsonb', 'uuid',
  'decimal', 'numeric', 'serial', 'bigserial', 'real', 'double precision',
]);

type SchemaValidationResult =
  | { ok: true; value: { tables: SchemaTable[]; sql: string } | null }
  | { ok: false; error: string };

/**
 * Valida e normaliza o `schema_json` recebido do cliente.
 * Aceita ambas as convenções (`pk`/`nullable`/`fk` vinda do editor visual
 * e `notNull`/`references` interna do schema-generator) e converte para
 * a forma canônica usada pelo `renderSql`.
 */
function validateSchemaJson(input: unknown): SchemaValidationResult {
  if (input === null) return { ok: true, value: null };
  if (typeof input !== 'object') {
    return { ok: false, error: 'schema_json deve ser objeto ou null' };
  }
  const obj = input as Record<string, unknown>;
  if (!Array.isArray(obj.tables)) {
    return { ok: false, error: 'schema_json.tables deve ser array' };
  }
  if (obj.tables.length === 0) {
    return { ok: false, error: 'schema_json.tables não pode ser vazio' };
  }
  if (obj.tables.length > 50) {
    return { ok: false, error: 'schema_json.tables: máximo 50 tabelas' };
  }
  const seenTables = new Set<string>();
  const tables: SchemaTable[] = [];
  for (const raw of obj.tables) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'tabela inválida (não é objeto)' };
    }
    const t = raw as Record<string, unknown>;
    const name = typeof t.name === 'string' ? t.name.trim() : '';
    if (!name || !SNAKE_CASE.test(name) || name.length > 63) {
      return { ok: false, error: `nome de tabela inválido: "${String(t.name ?? '')}" (use snake_case)` };
    }
    if (seenTables.has(name)) {
      return { ok: false, error: `tabela duplicada: "${name}"` };
    }
    seenTables.add(name);
    const label = typeof t.label === 'string' && t.label.trim() ? t.label.trim().slice(0, 120) : name;
    if (!Array.isArray(t.columns) || t.columns.length === 0) {
      return { ok: false, error: `tabela "${name}" precisa de pelo menos 1 coluna` };
    }
    if (t.columns.length > 40) {
      return { ok: false, error: `tabela "${name}": máximo 40 colunas` };
    }
    const seenCols = new Set<string>();
    const columns: SchemaColumn[] = [];
    for (const rc of t.columns) {
      if (!rc || typeof rc !== 'object') {
        return { ok: false, error: `coluna inválida em "${name}"` };
      }
      const c = rc as Record<string, unknown>;
      const cname = typeof c.name === 'string' ? c.name.trim() : '';
      if (!cname || !SNAKE_CASE.test(cname) || cname.length > 63) {
        return { ok: false, error: `nome de coluna inválido em "${name}": "${String(c.name ?? '')}"` };
      }
      if (seenCols.has(cname)) {
        return { ok: false, error: `coluna duplicada em "${name}": "${cname}"` };
      }
      seenCols.add(cname);
      const ctype = typeof c.type === 'string' ? c.type.trim().toLowerCase() : '';
      if (!ctype || !ALLOWED_TYPES.has(ctype)) {
        return { ok: false, error: `tipo inválido em ${name}.${cname}: "${String(c.type ?? '')}"` };
      }
      // pk -> serial PRIMARY KEY (id-style); nullable=false -> notNull
      const pk = c.pk === true || (cname === 'id' && (ctype === 'serial' || ctype === 'bigserial'));
      const nullable = c.nullable === true;
      const notNull = pk ? true : !nullable;
      // fk: { table, column } | references: { table, column }
      let references: { table: string; column: string } | undefined;
      const fk = (c.fk ?? c.references) as unknown;
      if (fk && typeof fk === 'object') {
        const f = fk as Record<string, unknown>;
        const ft = typeof f.table === 'string' ? f.table.trim() : '';
        const fc = typeof f.column === 'string' ? f.column.trim() : '';
        if (ft && fc) {
          if (!SNAKE_CASE.test(ft) || !SNAKE_CASE.test(fc)) {
            return { ok: false, error: `FK inválida em ${name}.${cname}` };
          }
          references = { table: ft, column: fc };
        }
      }
      const col: SchemaColumn = { name: cname, type: pk && ctype === 'integer' ? 'serial' : ctype };
      if (notNull) col.notNull = true;
      if (references) col.references = references;
      columns.push(col);
    }
    tables.push({ name, label, columns });
  }
  return { ok: true, value: { tables, sql: renderSql(tables) } };
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const project = await getProject(user.id, id);
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const [messages, html] = await Promise.all([
    listMessages(id),
    getLatestHtml(id),
  ]);
  return NextResponse.json({ project, messages, html });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const rl = await rateLimit(`project:write:${user.id}`, 60, 60);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas alterações. Tente novamente em ${Math.ceil(rl.resetIn)} s.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const body = await req.json().catch(() => ({}));

  // Validate template_id (must exist in registry, or null to clear).
  let template_id: string | null | undefined = undefined;
  if (body?.template_id === null) {
    template_id = null;
  } else if (typeof body?.template_id === 'string') {
    if (!getTemplate(body.template_id)) {
      return NextResponse.json({ error: 'template_id inválido' }, { status: 400 });
    }
    template_id = body.template_id;
  }

  // Validate blocks (must be array of known ids, max 20, or null to clear).
  let blocks: string[] | null | undefined = undefined;
  if (body?.blocks === null) {
    blocks = null;
  } else if (Array.isArray(body?.blocks)) {
    if (body.blocks.length > 20) {
      return NextResponse.json({ error: 'blocks: máximo 20' }, { status: 400 });
    }
    const cleaned: string[] = [];
    for (const b of body.blocks) {
      if (typeof b !== 'string' || !getBlock(b)) {
        return NextResponse.json({ error: `bloco inválido: ${b}` }, { status: 400 });
      }
      if (!cleaned.includes(b)) cleaned.push(b);
    }
    blocks = cleaned;
  }

  // Validate schema_json (object with tables[] or null to clear).
  let schema: { tables: SchemaTable[]; sql: string } | null | undefined = undefined;
  if (body && Object.prototype.hasOwnProperty.call(body, 'schema_json')) {
    const r = validateSchemaJson(body.schema_json);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
    schema = r.value;
  }

  const project = await updateProject(user.id, id, {
    name: typeof body?.name === 'string' ? body.name.slice(0, 120) : undefined,
    description: typeof body?.description === 'string' ? body.description.slice(0, 500) : undefined,
    is_public: typeof body?.is_public === 'boolean' ? body.is_public : undefined,
    template_id,
    blocks,
    schema,
  });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ project });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const rl = await rateLimit(`project:write:${user.id}`, 60, 60);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas alterações. Tente novamente em ${Math.ceil(rl.resetIn)} s.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const ok = await deleteProject(user.id, id);
  if (!ok) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
