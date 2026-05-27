/**
 * Catálogo de ações que o MCP pode executar. Adicionar uma nova ação =
 * adicionar um literal aqui + um handler em `executor.ts`. O orchestrator
 * só conhece esses tipos; a tecnologia concreta vive nos /modules.
 */

export const ACTION_TYPES = [
  'project.create',
  'project.read',
  'project.save_file',
  'project.build',
  'project.deploy',
  'file.create',
  'file.update',
  'file.delete',
  'github.create_issue',
  'github.create_pr',
] as const;

export type ActionType = (typeof ACTION_TYPES)[number];

export interface ActionInput {
  type: ActionType;
  projectId?: number | null;
  userId: number;
  payload: Record<string, unknown>;
}

export type ActionResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string };

export interface ActionRecord {
  id: number;
  user_id: number;
  project_id: number | null;
  type: ActionType;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  status: 'pending' | 'ok' | 'error';
  error: string | null;
  created_at: string;
  finished_at: string | null;
}
