import 'server-only';
import {
  listUserProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  listMessages,
  appendMessage,
  getLatestHtml,
  saveHtml,
  recordVersion,
  listProjectVersions,
  getProjectVersion,
  duplicateProject,
  forkPublicProject,
  saveBuilderMeta,
  touchProject,
  listPublicProjects,
  getPublicProjectBySlug,
  getProjectAuthor,
  type Project,
  type VersionSource,
  type ProjectVersionMeta,
} from '@/lib/projects';
import { NotFoundError } from '@/lib/errors';

/**
 * projectService.ts — Phase 03 (Services Layer)
 *
 * Camada fina sobre `src/lib/projects.ts`. O objetivo é:
 *   1. Centralizar a "superfície" que rotas importam (uma única origem).
 *   2. Adicionar orquestrações que não pertencem ao módulo CRUD puro
 *      (ex.: createProjectWithSeed que aplica defaults + size limits).
 *   3. Lançar `NotFoundError` em vez de devolver `null`, deixando os
 *      handlers de rota mais magros (catch -> apiFromAppError).
 *
 * Helpers que ainda devolvem `null` (sem throw) são intencionais: a rota
 * pode preferir tratamento custom (ex.: redirect, fallback).
 */

// re-exports puros (compat / conveniência)
export {
  listUserProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  listMessages,
  appendMessage,
  getLatestHtml,
  saveHtml,
  recordVersion,
  listProjectVersions,
  getProjectVersion,
  duplicateProject,
  forkPublicProject,
  saveBuilderMeta,
  touchProject,
  listPublicProjects,
  getPublicProjectBySlug,
  getProjectAuthor,
  type Project,
  type VersionSource,
  type ProjectVersionMeta,
};

/**
 * Cria um projeto aplicando os limites e defaults canônicos do produto:
 *   - nome default 'Novo App'
 *   - nome trim + cap 120 chars
 *   - description cap 500 chars
 */
export async function createProjectWithSeed(
  userId: number,
  name?: string,
  description?: string,
): Promise<Project> {
  const cleanName = (typeof name === 'string' && name.trim() ? name.trim() : 'Novo App').slice(0, 120);
  const cleanDesc = typeof description === 'string' ? description.slice(0, 500) : undefined;
  return createProject(userId, cleanName, cleanDesc);
}

/**
 * Versão de `getProject` que lança `NotFoundError` quando não encontrar.
 * Use em rotas que apenas devolveriam 404 nesse caso.
 */
export async function getProjectOrThrow(userId: number, projectId: number): Promise<Project> {
  const p = await getProject(userId, projectId);
  if (!p) throw new NotFoundError('not found');
  return p;
}

/** Clona um projeto do próprio usuário; lança 404 se não existir. */
export async function cloneProject(userId: number, projectId: number): Promise<Project> {
  const cloned = await duplicateProject(userId, projectId);
  if (!cloned) throw new NotFoundError('not found');
  return cloned;
}

/** Carrega o "bundle" usado pelo Builder (project + messages + html atual). */
export async function getProjectBundle(userId: number, projectId: number) {
  const project = await getProjectOrThrow(userId, projectId);
  const [messages, html] = await Promise.all([
    listMessages(projectId),
    getLatestHtml(projectId),
  ]);
  return { project, messages, html };
}

export async function listVersionsOrThrow(
  userId: number,
  projectId: number,
  limit = 30,
): Promise<ProjectVersionMeta[]> {
  const versions = await listProjectVersions(userId, projectId, limit);
  if (versions === null) throw new NotFoundError('not found');
  return versions;
}

export async function getVersionOrThrow(
  userId: number,
  projectId: number,
  versionId: number,
) {
  const v = await getProjectVersion(userId, projectId, versionId);
  if (!v) throw new NotFoundError('not found');
  return v;
}
