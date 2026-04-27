import 'server-only';
import { query, queryOne } from './db';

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
  template_id: string | null;
  blocks_json: string[] | null;
  schema_json: unknown | null;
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

export async function listUserProjects(userId: number): Promise<Project[]> {
  return query<Project>(
    `SELECT id, user_id, slug, name, description, status, is_public, created_at, updated_at,
            template_id, blocks_json, schema_json
       FROM projects
      WHERE user_id = $1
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
     RETURNING id, user_id, slug, name, description, status, is_public, created_at, updated_at`,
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
            template_id, blocks_json, schema_json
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
    schema?: unknown | null;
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
  if (patch.schema !== undefined) {
    sets.push(`schema_json = $${i++}::jsonb`);
    vals.push(patch.schema === null ? null : JSON.stringify(patch.schema));
  }
  if (!sets.length) return getProject(userId, projectId);
  sets.push(`updated_at = NOW()`);
  vals.push(projectId, userId);
  return queryOne<Project>(
    `UPDATE projects SET ${sets.join(', ')}
       WHERE id = $${i++} AND user_id = $${i}
       RETURNING id, user_id, slug, name, description, status, is_public, created_at, updated_at,
                 template_id, blocks_json, schema_json`,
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

export type VersionSource = 'build' | 'rebuild' | 'onboarding' | 'revert';

export type ProjectVersionMeta = {
  id: number;
  source: VersionSource;
  note: string | null;
  created_at: string;
  size: number;
};

/**
 * Persists the current HTML for a project AND records an immutable version
 * row in `project_versions`. `source` documents what triggered the save and
 * is used by the UI to color-code the timeline.
 */
export async function saveHtml(
  projectId: number,
  html: string,
  source: VersionSource = 'build',
  note?: string
): Promise<void> {
  await query(
    `INSERT INTO project_files (project_id, path, content, language)
     VALUES ($1, 'index.html', $2, 'html')
     ON CONFLICT (project_id, path)
     DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()`,
    [projectId, html]
  );
  await query(`UPDATE projects SET updated_at = NOW() WHERE id = $1`, [projectId]);
  await recordVersion(projectId, html, source, note);
}

export async function recordVersion(
  projectId: number,
  html: string,
  source: VersionSource,
  note?: string
): Promise<{ id: number; created_at: string }> {
  const row = await queryOne<{ id: number; created_at: string }>(
    `INSERT INTO project_versions (project_id, html, source, note)
     VALUES ($1, $2, $3, $4)
     RETURNING id, created_at`,
    [projectId, html, source, note ?? null]
  );
  if (!row) throw new Error('Failed to record version');
  return row;
}

export async function listProjectVersions(
  userId: number,
  projectId: number,
  limit = 30
): Promise<ProjectVersionMeta[] | null> {
  const owned = await getProject(userId, projectId);
  if (!owned) return null;
  return query<ProjectVersionMeta>(
    `SELECT id, source, note, created_at, length(html) AS size
       FROM project_versions
      WHERE project_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [projectId, limit]
  );
}

export async function getProjectVersion(
  userId: number,
  projectId: number,
  versionId: number
): Promise<{ id: number; html: string; source: VersionSource; note: string | null; created_at: string } | null> {
  const owned = await getProject(userId, projectId);
  if (!owned) return null;
  return queryOne(
    `SELECT id, html, source, note, created_at
       FROM project_versions
      WHERE id = $1 AND project_id = $2`,
    [versionId, projectId]
  );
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
            template_id, blocks_json, schema_json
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
    `SELECT id, user_id, slug, name, description, status, is_public, created_at, updated_at
       FROM projects WHERE slug = $1 AND is_public = TRUE`,
    [slug]
  );
  if (!project) return null;
  const html = await getLatestHtml(project.id);
  return { project, html };
}
