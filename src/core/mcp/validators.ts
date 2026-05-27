import type { ActionInput, ActionType } from './actions';

/**
 * Validação de entrada das ações MCP.
 *
 * Política Flow182: cada ação valida campos obrigatórios ANTES de criar
 * a row em `actions` — evita poluir o audit trail com pendings que nunca
 * tinham chance de virar `ok`. Mensagens curtas, em pt-BR, prontas para
 * subir até o cliente sem reformatação.
 *
 * Returns:
 *   - `{ ok: true }` se input válido.
 *   - `{ ok: false, error: '...' }` com a primeira falha encontrada.
 */
export type ValidationResult = { ok: true } | { ok: false; error: string };

function requirePayloadString(
  payload: Record<string, unknown> | undefined,
  field: string
): string | null {
  const v = payload?.[field];
  if (typeof v !== 'string' || !v.trim()) {
    return `payload.${field} é obrigatório (string)`;
  }
  return null;
}

function requireProjectId(input: ActionInput): string | null {
  if (typeof input.projectId !== 'number' || !Number.isFinite(input.projectId) || input.projectId <= 0) {
    return 'projectId é obrigatório';
  }
  return null;
}

const VALIDATORS: Record<ActionType, (i: ActionInput) => string | null> = {
  'project.create': (i) => requirePayloadString(i.payload, 'name'),

  'project.read': (i) => requireProjectId(i),

  'project.save_file': (i) =>
    requireProjectId(i) ?? requirePayloadString(i.payload, 'content'),

  'project.build': (i) => requireProjectId(i),

  'project.deploy': (i) => requireProjectId(i),

  'file.create': (i) =>
    requireProjectId(i) ??
    requirePayloadString(i.payload, 'path') ??
    requirePayloadString(i.payload, 'content'),

  'file.update': (i) =>
    requireProjectId(i) ??
    requirePayloadString(i.payload, 'path') ??
    requirePayloadString(i.payload, 'content'),

  'file.delete': (i) =>
    requireProjectId(i) ?? requirePayloadString(i.payload, 'path'),

  'github.create_issue': (i) =>
    requirePayloadString(i.payload, 'repo') ??
    requirePayloadString(i.payload, 'title'),

  'github.create_pr': (i) =>
    requirePayloadString(i.payload, 'repo') ??
    requirePayloadString(i.payload, 'head') ??
    requirePayloadString(i.payload, 'base') ??
    requirePayloadString(i.payload, 'title'),
};

export function validateAction(input: ActionInput): ValidationResult {
  if (typeof input.userId !== 'number' || input.userId <= 0) {
    return { ok: false, error: 'userId inválido' };
  }
  const fn = VALIDATORS[input.type];
  if (!fn) return { ok: false, error: `ação desconhecida: ${input.type}` };
  const err = fn(input);
  return err ? { ok: false, error: err } : { ok: true };
}
