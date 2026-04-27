import 'server-only';
import { query, queryOne } from '@/infra/db';
import { createProject, saveHtml, createFile, updateFile, deleteFile, listFiles } from '@/modules/projects';
import { createIssue, createPullRequest } from '@/modules/integrations/github';
import { getEngine, type EngineKind } from '@/engines';
import {
  ACTION_TYPES,
  type ActionInput,
  type ActionRecord,
  type ActionResult,
  type ActionType,
} from './actions';
import { validateAction } from './validators';

/**
 * Executor — único ponto que pode disparar uma ação. Persiste 1 linha em
 * `actions` por execução (status pending → ok|error) e devolve o resultado
 * tipado para o orchestrator. Ações DESCONHECIDAS são rejeitadas.
 */
export async function executeAction(input: ActionInput): Promise<ActionResult> {
  if (!ACTION_TYPES.includes(input.type)) {
    return { ok: false, error: `unknown action: ${input.type}` };
  }
  const v = validateAction(input);
  if (!v.ok) {
    return { ok: false, error: v.error };
  }

  const row = await queryOne<{ id: number }>(
    `INSERT INTO actions (user_id, project_id, type, payload, status)
     VALUES ($1, $2, $3, $4::jsonb, 'pending')
     RETURNING id`,
    [
      input.userId,
      input.projectId ?? null,
      input.type,
      JSON.stringify(input.payload ?? {}),
    ]
  );
  const actionId = row!.id;

  try {
    const data = await dispatch(input);
    await query(
      `UPDATE actions SET result = $2::jsonb, status = 'ok', finished_at = NOW()
        WHERE id = $1`,
      [actionId, JSON.stringify(data)]
    );
    return { ok: true, data };
  } catch (err: any) {
    const msg = String(err?.message || err);
    await query(
      `UPDATE actions SET status = 'error', error = $2, finished_at = NOW()
        WHERE id = $1`,
      [actionId, msg.slice(0, 500)]
    );
    return { ok: false, error: msg };
  }
}

async function dispatch(input: ActionInput): Promise<Record<string, unknown>> {
  const t = input.type as ActionType;
  const p = input.payload || {};

  switch (t) {
    case 'project.create': {
      const name = String(p.name ?? 'Novo App');
      const description = (p.description as string | undefined) ?? null;
      const proj = await createProject(input.userId, name, description ?? undefined);
      return { projectId: proj.id, slug: proj.slug };
    }

    case 'project.save_file': {
      // Hoje a plataforma persiste o artefato principal como HTML único
      // (ver modules/projects.saveHtml). Quando project_files virar árvore
      // multi-arquivo, expandir aqui — contrato externo não muda.
      if (!input.projectId) throw new Error('projectId required');
      const content = String(p.content ?? '');
      await saveHtml(input.projectId, content);
      return { projectId: input.projectId, bytes: content.length };
    }

    case 'project.build': {
      if (!input.projectId) throw new Error('projectId required');
      const kind = (p.engine as EngineKind | undefined) ?? 'web';
      await getEngine(kind).build(String(input.projectId));
      return { engine: kind, projectId: input.projectId };
    }

    case 'project.deploy': {
      if (!input.projectId) throw new Error('projectId required');
      const kind = (p.engine as EngineKind | undefined) ?? 'web';
      await getEngine(kind).deploy(String(input.projectId));
      return { engine: kind, projectId: input.projectId };
    }

    case 'project.read': {
      if (!input.projectId) throw new Error('projectId required');
      const files = await listFiles(input.projectId);
      return {
        count: files.length,
        files: files.map((f) => ({ path: f.path, language: f.language })),
      };
    }

    case 'file.create': {
      if (!input.projectId) throw new Error('projectId required');
      const path = String(p.path ?? '');
      const content = String(p.content ?? '');
      const language = (p.language as string | undefined) ?? null;
      const row = await createFile(input.projectId, path, content, language);
      return { fileId: row.id, path: row.path };
    }

    case 'file.update': {
      if (!input.projectId) throw new Error('projectId required');
      const path = String(p.path ?? '');
      const content = String(p.content ?? '');
      const row = await updateFile(input.projectId, path, content);
      if (!row) throw new Error(`file not found: ${path}`);
      return { fileId: row.id, path: row.path };
    }

    case 'file.delete': {
      if (!input.projectId) throw new Error('projectId required');
      const path = String(p.path ?? '');
      const ok = await deleteFile(input.projectId, path);
      return { deleted: ok, path };
    }

    case 'github.create_issue': {
      const repo = String(p.repo ?? '');
      const title = String(p.title ?? '');
      const body = (p.body as string | undefined) ?? undefined;
      const issue = await createIssue(input.userId, repo, title, body);
      return { ...issue };
    }

    case 'github.create_pr': {
      const repo = String(p.repo ?? '');
      const head = String(p.head ?? '');
      const base = String(p.base ?? '');
      const title = String(p.title ?? '');
      const body = (p.body as string | undefined) ?? undefined;
      const pr = await createPullRequest(input.userId, repo, head, base, title, body);
      return { ...pr };
    }

    default: {
      // exhaustive guard
      const _never: never = t;
      throw new Error(`unhandled action: ${String(_never)}`);
    }
  }
}

export async function listActions(
  userId: number,
  opts: { projectId?: number; limit?: number } = {}
): Promise<ActionRecord[]> {
  const limit = Math.min(opts.limit ?? 50, 200);
  if (opts.projectId) {
    return query<ActionRecord>(
      `SELECT id, user_id, project_id, type, payload, result, status, error,
              created_at, finished_at
         FROM actions
        WHERE user_id = $1 AND project_id = $2
        ORDER BY created_at DESC
        LIMIT $3`,
      [userId, opts.projectId, limit]
    );
  }
  return query<ActionRecord>(
    `SELECT id, user_id, project_id, type, payload, result, status, error,
            created_at, finished_at
       FROM actions
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [userId, limit]
  );
}
