import 'server-only';
import { query, queryOne } from '@/infra/db';

/**
 * File-tree storage para apps gerados pelo builder.
 *
 * Cada projeto tem N linhas em `project_files` (UNIQUE por path). Estes
 * helpers são chamados pelo executor MCP (file.create / file.update /
 * file.delete / project.read) e diretamente pelo orchestrator quando
 * persiste uma `ProjectTree` recém-gerada.
 */

export interface ProjectFileRow {
  id: number;
  project_id: number;
  path: string;
  content: string;
  language: string | null;
  created_at: string;
  updated_at: string;
}

export async function createFile(
  projectId: number,
  path: string,
  content: string,
  language?: string | null
): Promise<ProjectFileRow> {
  const row = await queryOne<ProjectFileRow>(
    `INSERT INTO project_files (project_id, path, content, language)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (project_id, path)
       DO UPDATE SET content = EXCLUDED.content,
                     language = EXCLUDED.language,
                     updated_at = NOW()
     RETURNING *`,
    [projectId, path, content, language ?? null]
  );
  return row!;
}

export async function updateFile(
  projectId: number,
  path: string,
  content: string
): Promise<ProjectFileRow | null> {
  return queryOne<ProjectFileRow>(
    `UPDATE project_files
        SET content = $3, updated_at = NOW()
      WHERE project_id = $1 AND path = $2
      RETURNING *`,
    [projectId, path, content]
  );
}

export async function deleteFile(
  projectId: number,
  path: string
): Promise<boolean> {
  const r = await queryOne<{ id: number }>(
    `DELETE FROM project_files
      WHERE project_id = $1 AND path = $2
      RETURNING id`,
    [projectId, path]
  );
  return !!r;
}

export async function listFiles(projectId: number): Promise<ProjectFileRow[]> {
  return query<ProjectFileRow>(
    `SELECT id, project_id, path, content, language, created_at, updated_at
       FROM project_files
      WHERE project_id = $1
      ORDER BY path ASC`,
    [projectId]
  );
}
