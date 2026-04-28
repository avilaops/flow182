import 'server-only';
import { query, queryOne } from '@/infra/db';

export type Project = {
  id: number;
  user_id: number;
  slug: string;
  name: string;
  description: string | null;
  status: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  template_id: string | null;
  blocks_json: string[] | null;
  schema_json: { sql?: string; tables?: unknown[] } | null;
};

export type ChatMessageRow = {
  id: number;
  project_id: number;
  role: 'system' | 'user' | 'assistant';
  content: string;
  created_at: string;
};

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40) || 'app';
  const rand = Math.random().toString(36).slice(2, 7);
  return `${base}-${rand}`;
}

export async function listUserProjects(
  userId: number,
  opts: { includeArchived?: boolean; onlyArchived?: boolean } = {}
): Promise<Project[]> {
  let where = `WHERE user_id = $1`;
  if (opts.onlyArchived) where += ` AND archived_at IS NOT NULL`;
  else if (!opts.includeArchived) where += ` AND archived_at IS NULL`;
  return query<Project>(
    `SELECT id, user_id, slug, name, description, status, is_public, created_at, updated_at,
            archived_at, template_id, blocks_json, schema_json
       FROM projects
      ${where}
      ORDER BY updated_at DESC
      LIMIT 100`,
    [userId]
  );
}

export async function createProject(
  userId: number,
  name: string,
  description?: string
): Promise<Project> {
  const slug = makeSlug(name);
  const row = await queryOne<Project>(
    `INSERT INTO projects (user_id, slug, name, description)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, slug, name, description, status, is_public, created_at, updated_at, archived_at`,
    [userId, slug, name, description || null]
  );
  if (!row) throw new Error('Failed to create project');
  return row;
}

export async function getProject(
  userId: number,
  projectId: number
): Promise<Project | null> {
  return queryOne<Project>(
    `SELECT id, user_id, slug, name, description, status, is_public, created_at, updated_at,
            archived_at, template_id, blocks_json, schema_json
       FROM projects
      WHERE id = $1 AND user_id = $2`,
    [projectId, userId]
  );
}

export async function updateProject(
  userId: number,
  projectId: number,
  patch: {
    name?: string;
    description?: string;
    is_public?: boolean;
    template_id?: string | null;
    blocks?: string[] | null;
  }
): Promise<Project | null> {
  const sets: string[] = [];
  const vals: any[] = [];
  let i = 1;
  if (typeof patch.name === 'string') { sets.push(`name = $${i++}`); vals.push(patch.name); }
  if (typeof patch.description === 'string') { sets.push(`description = $${i++}`); vals.push(patch.description); }
  if (typeof patch.is_public === 'boolean') { sets.push(`is_public = $${i++}`); vals.push(patch.is_public); }
  if (patch.template_id !== undefined) {
    sets.push(`template_id = $${i++}`);
    vals.push(patch.template_id);
  }
  if (patch.blocks !== undefined) {
    sets.push(`blocks_json = $${i++}::jsonb`);
    vals.push(patch.blocks === null ? null : JSON.stringify(patch.blocks));
  }
  if (!sets.length) return getProject(userId, projectId);
  sets.push(`updated_at = NOW()`);
  vals.push(projectId, userId);
  return queryOne<Project>(
    `UPDATE projects SET ${sets.join(', ')}
       WHERE id = $${i++} AND user_id = $${i}
       RETURNING id, user_id, slug, name, description, status, is_public, created_at, updated_at,
                 archived_at, template_id, blocks_json, schema_json`,
    vals
  );
}

export async function deleteProject(userId: number, projectId: number): Promise<boolean> {
  const r = await query(
    `DELETE FROM projects WHERE id = $1 AND user_id = $2 RETURNING id`,
    [projectId, userId]
  );
  return r.length > 0;
}

/**
 * Bulk hard-delete. Owner-scoped: only deletes rows where user_id
 * matches, so a malicious id list cannot touch other users' projects.
 * Returns the number of deleted rows. Cascades (project_files,
 * chat_messages, deployments) follow whatever the schema declares.
 */
export async function deleteManyProjects(
  userId: number,
  projectIds: number[]
): Promise<number> {
  if (!projectIds.length) return 0;
  const rows = await query<{ id: number }>(
    `DELETE FROM projects
      WHERE user_id = $1 AND id = ANY($2::int[])
      RETURNING id`,
    [userId, projectIds]
  );
  return rows.length;
}

/**
 * Soft-archive (or unarchive) a project. Sets archived_at = NOW() / NULL.
 * Keeps all data (HTML, files, deployments) and only hides from the
 * default dashboard listing.
 */
export async function setProjectArchived(
  userId: number,
  projectId: number,
  archived: boolean
): Promise<Project | null> {
  return queryOne<Project>(
    `UPDATE projects
        SET archived_at = ${archived ? 'NOW()' : 'NULL'},
            updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING id, user_id, slug, name, description, status, is_public,
                created_at, updated_at, archived_at,
                template_id, blocks_json, schema_json`,
    [projectId, userId]
  );
}

/**
 * Bulk soft-archive (or unarchive). Owner-scoped: only updates rows
 * where user_id matches, so a malicious id list cannot touch other
 * users' projects. Returns the number of affected rows.
 */
export async function setManyProjectsArchived(
  userId: number,
  projectIds: number[],
  archived: boolean
): Promise<number> {
  if (!projectIds.length) return 0;
  const rows = await query<{ id: number }>(
    `UPDATE projects
        SET archived_at = ${archived ? 'NOW()' : 'NULL'},
            updated_at = NOW()
      WHERE user_id = $1 AND id = ANY($2::int[])
      RETURNING id`,
    [userId, projectIds]
  );
  return rows.length;
}

export async function listMessages(projectId: number): Promise<ChatMessageRow[]> {
  return query<ChatMessageRow>(
    `SELECT id, project_id, role, content, created_at
       FROM chat_messages
      WHERE project_id = $1
      ORDER BY id ASC`,
    [projectId]
  );
}

export async function appendMessage(
  projectId: number,
  role: 'system' | 'user' | 'assistant',
  content: string,
  tokens?: number
): Promise<void> {
  await query(
    `INSERT INTO chat_messages (project_id, role, content, tokens) VALUES ($1, $2, $3, $4)`,
    [projectId, role, content, tokens ?? null]
  );
}

export async function getLatestHtml(projectId: number): Promise<string | null> {
  const row = await queryOne<{ content: string }>(
    `SELECT content FROM project_files
      WHERE project_id = $1 AND path = 'index.html'`,
    [projectId]
  );
  return row?.content || null;
}

export async function saveHtml(projectId: number, html: string): Promise<void> {
  await query(
    `INSERT INTO project_files (project_id, path, content, language)
     VALUES ($1, 'index.html', $2, 'html')
     ON CONFLICT (project_id, path)
     DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()`,
    [projectId, html]
  );
  await query(`UPDATE projects SET updated_at = NOW() WHERE id = $1`, [projectId]);
}

export async function touchProject(projectId: number): Promise<void> {
  await query(`UPDATE projects SET updated_at = NOW() WHERE id = $1`, [projectId]);
}

/**
 * Persiste metadados do builder (template selecionado, blocos usados e schema
 * de dados detectado) no projeto. Usado pelo /api/onboarding após createProject.
 */
export async function saveBuilderMeta(
  projectId: number,
  meta: { templateId: string; blocks: string[]; schema: unknown }
): Promise<void> {
  await query(
    `UPDATE projects
        SET template_id = $2,
            blocks_json = $3::jsonb,
            schema_json = $4::jsonb,
            updated_at = NOW()
      WHERE id = $1`,
    [projectId, meta.templateId, JSON.stringify(meta.blocks), JSON.stringify(meta.schema)]
  );
}

export async function forkPublicProject(
  newOwnerId: number,
  slug: string
): Promise<Project | null> {
  const src = await queryOne<Project>(
    `SELECT id, user_id, slug, name, description, status, is_public, created_at, updated_at,
            archived_at, template_id, blocks_json, schema_json
       FROM projects WHERE slug = $1 AND is_public = TRUE`,
    [slug]
  );
  if (!src) return null;
  // Forkar o próprio projeto não agrega valor (gera lixo no dashboard).
  // Ver docs/qa/AUDITORIA-R2.md §2.
  if (src.user_id === newOwnerId) return null;
  const html = await getLatestHtml(src.id);
  const cloneName = `${src.name} (fork)`;
  const cloned = await createProject(newOwnerId, cloneName, src.description || undefined);
  if (html) await saveHtml(cloned.id, html);
  if (src.template_id || src.blocks_json || src.schema_json) {
    await query(
      `UPDATE projects SET template_id = $2, blocks_json = $3::jsonb, schema_json = $4::jsonb,
                            updated_at = NOW() WHERE id = $1`,
      [cloned.id, src.template_id, JSON.stringify(src.blocks_json || []), JSON.stringify(src.schema_json || null)]
    );
  }
  await query(
    `INSERT INTO chat_messages (project_id, role, content)
     VALUES ($1, 'system', $2)`,
    [cloned.id, `Forkado a partir de /share/${src.slug}`]
  );
  return cloned;
}

/**
 * Project export — owner-scoped JSON snapshot. Returns project metadata
 * and all attached files (path/content/language) so the user can keep a
 * portable backup. user_id and internal numeric ids are NOT included
 * because they are meaningless outside this database.
 */
export type ProjectExport = {
  format: 'flow182.project';
  version: 1;
  exported_at: string;
  project: {
    slug: string;
    name: string;
    description: string | null;
    status: string;
    is_public: boolean;
    created_at: string;
    updated_at: string;
    template_id: string | null;
    blocks_json: string[] | null;
    schema_json: { sql?: string; tables?: unknown[] } | null;
  };
  files: Array<{ path: string; language: string | null; content: string }>;
};

export async function getProjectExport(
  userId: number,
  projectId: number
): Promise<ProjectExport | null> {
  const p = await getProject(userId, projectId);
  if (!p) return null;
  const files = await query<{ path: string; language: string | null; content: string }>(
    `SELECT path, language, content
       FROM project_files
      WHERE project_id = $1
      ORDER BY path ASC`,
    [p.id]
  );
  return {
    format: 'flow182.project',
    version: 1,
    exported_at: new Date().toISOString(),
    project: {
      slug: p.slug,
      name: p.name,
      description: p.description,
      status: p.status,
      is_public: p.is_public,
      created_at: p.created_at,
      updated_at: p.updated_at,
      template_id: p.template_id,
      blocks_json: p.blocks_json,
      schema_json: p.schema_json,
    },
    files,
  };
}

/**
 * Bulk export bundle — multiple ProjectExport snapshots in a single
 * JSON envelope. Owner-scoped (each id passes through getProjectExport
 * which already requires user_id match), so a malicious id list
 * cannot leak other users' projects; missing/foreign ids are silently
 * dropped from the bundle.
 */
export type ProjectExportBundle = {
  format: 'flow182.projects.bundle';
  version: 1;
  exported_at: string;
  count: number;
  projects: ProjectExport[];
};

export async function getManyProjectsExport(
  userId: number,
  projectIds: number[]
): Promise<ProjectExportBundle> {
  const out: ProjectExport[] = [];
  for (const id of projectIds) {
    const one = await getProjectExport(userId, id);
    if (one) out.push(one);
  }
  return {
    format: 'flow182.projects.bundle',
    version: 1,
    exported_at: new Date().toISOString(),
    count: out.length,
    projects: out,
  };
}

/**
 * Project import — inverse of getProjectExport. Validates the JSON
 * shape, then creates a new project for the given user with a fresh
 * slug + id (the source slug/id are intentionally ignored, since a
 * different account / DB cannot reuse them). Restores all files
 * (path/language/content) and template/blocks/schema metadata.
 *
 * Always imports as is_public = FALSE — explicit re-publish is
 * required, both as a safety net and to avoid SEO duplicates.
 */
export type ProjectImportInput = {
  format?: string;
  version?: number;
  project?: {
    name?: unknown;
    description?: unknown;
    template_id?: unknown;
    blocks_json?: unknown;
    schema_json?: unknown;
  };
  files?: unknown;
};

const IMPORT_MAX_FILES = 50;
const IMPORT_MAX_FILE_BYTES = 512 * 1024; // 512 KB per file
const IMPORT_MAX_PATH_LEN = 200;
const IMPORT_BUNDLE_MAX_PROJECTS = 50;

/**
 * Bundle import — inverse of getManyProjectsExport. Iterates the
 * `projects` array of a flow182.projects.bundle envelope and imports
 * each one through the existing importProject(). Per-item errors are
 * collected and returned alongside successes, so a single bad project
 * doesn't abort the whole batch.
 */
export type ProjectBundleImportInput = {
  format?: string;
  version?: number;
  projects?: unknown;
};

export type ProjectBundleImportResult = {
  imported: Project[];
  errors: Array<{ index: number; error: string }>;
};

export async function importProjectBundle(
  userId: number,
  input: ProjectBundleImportInput
): Promise<ProjectBundleImportResult> {
  if (!input || typeof input !== 'object') throw new Error('invalid payload');
  if (input.format !== 'flow182.projects.bundle') throw new Error('unsupported format');
  if (input.version !== 1) throw new Error('unsupported version');
  const arr = Array.isArray(input.projects) ? input.projects : null;
  if (!arr) throw new Error('missing projects[]');
  if (arr.length === 0) throw new Error('empty bundle');
  if (arr.length > IMPORT_BUNDLE_MAX_PROJECTS) throw new Error('too many projects');

  const imported: Project[] = [];
  const errors: Array<{ index: number; error: string }> = [];
  for (let i = 0; i < arr.length; i++) {
    try {
      const p = await importProject(userId, arr[i] as ProjectImportInput);
      imported.push(p);
    } catch (e) {
      errors.push({ index: i, error: e instanceof Error ? e.message : 'import failed' });
    }
  }
  return { imported, errors };
}

export async function importProject(
  userId: number,
  input: ProjectImportInput
): Promise<Project> {
  if (!input || typeof input !== 'object') throw new Error('invalid payload');
  if (input.format !== 'flow182.project') throw new Error('unsupported format');
  if (input.version !== 1) throw new Error('unsupported version');
  const src = input.project;
  if (!src || typeof src !== 'object') throw new Error('missing project');
  const name = typeof src.name === 'string' ? src.name.trim().slice(0, 120) : '';
  if (!name) throw new Error('missing project.name');
  const description =
    typeof src.description === 'string' ? src.description.slice(0, 2000) : null;

  const filesIn = Array.isArray(input.files) ? input.files : [];
  if (filesIn.length > IMPORT_MAX_FILES) throw new Error('too many files');
  const files: Array<{ path: string; language: string | null; content: string }> = [];
  for (const f of filesIn) {
    if (!f || typeof f !== 'object') throw new Error('invalid file entry');
    const fp = (f as { path?: unknown }).path;
    const fc = (f as { content?: unknown }).content;
    const fl = (f as { language?: unknown }).language;
    if (typeof fp !== 'string' || !fp || fp.length > IMPORT_MAX_PATH_LEN) {
      throw new Error('invalid file.path');
    }
    if (fp.includes('..') || fp.startsWith('/') || fp.startsWith('\\')) {
      throw new Error('invalid file.path');
    }
    if (typeof fc !== 'string') throw new Error('invalid file.content');
    if (Buffer.byteLength(fc, 'utf8') > IMPORT_MAX_FILE_BYTES) {
      throw new Error('file too large');
    }
    files.push({
      path: fp,
      language: typeof fl === 'string' ? fl.slice(0, 32) : null,
      content: fc,
    });
  }

  const created = await createProject(userId, name, description || undefined);

  for (const f of files) {
    await query(
      `INSERT INTO project_files (project_id, path, content, language)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (project_id, path)
       DO UPDATE SET content = EXCLUDED.content, language = EXCLUDED.language, updated_at = NOW()`,
      [created.id, f.path, f.content, f.language]
    );
  }

  const templateId =
    typeof src.template_id === 'string' ? src.template_id.slice(0, 64) : null;
  const blocksJson =
    Array.isArray(src.blocks_json)
      ? (src.blocks_json.filter((b) => typeof b === 'string') as string[])
      : null;
  const schemaJson =
    src.schema_json && typeof src.schema_json === 'object' ? src.schema_json : null;

  if (templateId || blocksJson || schemaJson) {
    await query(
      `UPDATE projects SET template_id = $2, blocks_json = $3::jsonb, schema_json = $4::jsonb,
                            updated_at = NOW() WHERE id = $1`,
      [
        created.id,
        templateId,
        JSON.stringify(blocksJson || []),
        JSON.stringify(schemaJson || null),
      ]
    );
  }

  await query(
    `INSERT INTO chat_messages (project_id, role, content)
     VALUES ($1, 'system', $2)`,
    [created.id, `Importado de export Flow182 (${files.length} arquivo${files.length === 1 ? '' : 's'}).`]
  );

  const out = await getProject(userId, created.id);
  if (!out) throw new Error('import lost');
  return out;
}

export async function duplicateProject(
  userId: number,
  projectId: number
): Promise<Project | null> {
  const src = await getProject(userId, projectId);
  if (!src) return null;
  const html = await getLatestHtml(src.id);
  const cloneName = `${src.name} (cópia)`;
  const cloned = await createProject(userId, cloneName, src.description || undefined);
  if (html) await saveHtml(cloned.id, html);
  if (src.template_id || src.blocks_json || src.schema_json) {
    await query(
      `UPDATE projects SET template_id = $2, blocks_json = $3::jsonb, schema_json = $4::jsonb,
                            updated_at = NOW() WHERE id = $1`,
      [cloned.id, src.template_id, JSON.stringify(src.blocks_json || []), JSON.stringify(src.schema_json || null)]
    );
  }
  return getProject(userId, cloned.id);
}

export async function getProjectAuthor(projectId: number): Promise<{ name: string | null } | null> {
  return queryOne<{ name: string | null }>(
    `SELECT u.name FROM users u
       JOIN projects p ON p.user_id = u.id
      WHERE p.id = $1`,
    [projectId]
  );
}

export async function listPublicProjects(
  limit = 60,
  search?: string
): Promise<Array<Project & { author: string | null }>> {
  const term = (search || '').trim();
  if (term) {
    return query<Project & { author: string | null }>(
      `SELECT p.id, p.user_id, p.slug, p.name, p.description, p.status, p.is_public,
              p.created_at, p.updated_at, u.name AS author
         FROM projects p
         JOIN users u ON u.id = p.user_id
        WHERE p.is_public = TRUE
          AND (p.name ILIKE $1 OR p.description ILIKE $1)
        ORDER BY p.updated_at DESC
        LIMIT $2`,
      [`%${term}%`, limit]
    );
  }
  return query<Project & { author: string | null }>(
    `SELECT p.id, p.user_id, p.slug, p.name, p.description, p.status, p.is_public,
            p.created_at, p.updated_at, u.name AS author
       FROM projects p
       JOIN users u ON u.id = p.user_id
      WHERE p.is_public = TRUE
      ORDER BY p.updated_at DESC
      LIMIT $1`,
    [limit]
  );
}

export async function getPublicProjectBySlug(
  slug: string
): Promise<{ project: Project; html: string | null } | null> {
  const project = await queryOne<Project>(
    `SELECT id, user_id, slug, name, description, status, is_public, created_at, updated_at,
            archived_at
       FROM projects WHERE slug = $1 AND is_public = TRUE`,
    [slug]
  );
  if (!project) return null;
  const html = await getLatestHtml(project.id);
  return { project, html };
}

// File-tree helpers (Fase 03 MCP)
export { createFile, updateFile, deleteFile, listFiles } from './files';
export type { ProjectFileRow } from './files';
export { recordDeployment, listDeployments, syncDeploymentStatus } from './deployments';
export type { DeploymentRow, DeploymentProvider, DeploymentStatus } from './deployments';
