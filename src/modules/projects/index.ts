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
