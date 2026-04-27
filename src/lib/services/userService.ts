import 'server-only';
import { pool, query, queryOne } from '@/lib/db';
import {
  hashPassword,
  verifyPassword,
  clearSession,
  type SessionUser,
} from '@/lib/auth';
import { ValidationError } from '@/lib/errors';
import { withCache, cache } from '@/lib/cache';

/**
 * userService.ts — Phase 03 (Services Layer)
 *
 * Operações de conta do usuário autenticado: leitura do "self", update de
 * perfil/avatar/senha, exclusão de conta. Isola a route handler de toda a
 * lógica de validação e SQL.
 *
 * Convenções:
 *   - Funções recebem o `userId` (não a sessão inteira) sempre que possível.
 *   - Erros de validação usam `ValidationError` (mapeado p/ 400).
 *   - Funções que mutam senha exigem confirmação da senha atual.
 */

export type UserStats = {
  projects: number;
  messages: number;
};

export async function getUserStats(userId: number): Promise<UserStats> {
  // Phase 05: 30s read-through cache. Stats are fed into the dashboard and
  // are tolerant of slight staleness.
  return withCache(`user:${userId}:stats`, 30, async () => {
    const stats = await queryOne<UserStats>(
      `SELECT
         (SELECT COUNT(*)::int FROM projects WHERE user_id=$1) AS projects,
         (SELECT COUNT(*)::int FROM chat_messages cm JOIN projects p ON p.id = cm.project_id WHERE p.user_id=$1) AS messages`,
      [userId],
    );
    return stats ?? { projects: 0, messages: 0 };
  });
}

/** Invalidate cached stats for a user. Call after project create/delete or message append. */
export async function invalidateUserStats(userId: number): Promise<void> {
  await cache.del(`user:${userId}:stats`);
}

export async function getCurrentAccount(user: SessionUser): Promise<{
  user: SessionUser;
  stats: UserStats;
}> {
  const stats = await getUserStats(user.id);
  return { user, stats };
}

export type ProfilePatch = {
  name?: unknown;
  avatar_url?: unknown;
  newPassword?: unknown;
  currentPassword?: unknown;
};

/**
 * Aplica patch parcial ao perfil. Valida nome / avatar / senha conforme
 * regras antigas do route handler legado.
 *
 * Retorna `true` se algum campo foi alterado, `false` se o patch era no-op.
 */
export async function updateProfile(userId: number, body: ProfilePatch): Promise<boolean> {
  const sets: string[] = [];
  const vals: any[] = [];
  let i = 1;

  if (typeof body.name === 'string') {
    const n = body.name.trim().slice(0, 80);
    if (n) {
      sets.push(`name=$${i++}`);
      vals.push(n);
    }
  }

  // Avatar: aceita data URL (png/jpeg/webp/gif), https URL pública, ou null para remover.
  if (body.avatar_url === null) {
    sets.push(`avatar_url=NULL`);
  } else if (typeof body.avatar_url === 'string') {
    const av = body.avatar_url.trim();
    if (av.length === 0) {
      sets.push(`avatar_url=NULL`);
    } else if (av.startsWith('data:image/')) {
      if (av.length > 280_000) {
        throw new ValidationError('Imagem muito grande (máx ~200KB).');
      }
      if (!/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(av)) {
        throw new ValidationError('Formato de imagem inválido.');
      }
      sets.push(`avatar_url=$${i++}`);
      vals.push(av);
    } else if (/^https:\/\/[^\s]{4,1024}$/i.test(av)) {
      sets.push(`avatar_url=$${i++}`);
      vals.push(av);
    } else {
      throw new ValidationError('URL de avatar inválida.');
    }
  }

  if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
    if (body.newPassword.length < 8) {
      throw new ValidationError('Nova senha precisa ter ao menos 8 caracteres.');
    }
    if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
      throw new ValidationError('Senha atual obrigatória.');
    }
    const row = await queryOne<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id=$1',
      [userId],
    );
    if (!row || !(await verifyPassword(body.currentPassword, row.password_hash))) {
      throw new ValidationError('Senha atual incorreta.');
    }
    sets.push(`password_hash=$${i++}`);
    vals.push(await hashPassword(body.newPassword));
  }

  if (!sets.length) return false;

  sets.push(`updated_at = NOW()`);
  vals.push(userId);
  await query(`UPDATE users SET ${sets.join(', ')} WHERE id=$${i}`, vals);
  return true;
}

/**
 * Apaga a conta do usuário em transação. Garante consistência mesmo sem
 * FKs CASCADE. Mantém llm_logs e contact_messages com user_id NULL para
 * auditoria/segurança. Limpa cookie de sessão ao final.
 */
export async function deleteAccount(
  user: SessionUser,
  body: { currentPassword?: unknown; confirmEmail?: unknown },
): Promise<void> {
  const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const confirmEmail = typeof body?.confirmEmail === 'string' ? body.confirmEmail.trim().toLowerCase() : '';

  if (!currentPassword) {
    throw new ValidationError('Confirme sua senha para apagar a conta.');
  }
  if (confirmEmail !== user.email.toLowerCase()) {
    throw new ValidationError('Confirmação de e-mail não confere.');
  }

  const row = await queryOne<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id=$1',
    [user.id],
  );
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    throw new ValidationError('Senha incorreta.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'DELETE FROM chat_messages WHERE project_id IN (SELECT id FROM projects WHERE user_id=$1)',
      [user.id],
    );
    await client.query(
      'DELETE FROM project_files WHERE project_id IN (SELECT id FROM projects WHERE user_id=$1)',
      [user.id],
    );
    await client.query('DELETE FROM projects WHERE user_id=$1', [user.id]);
    await client.query('DELETE FROM password_reset_tokens WHERE user_id=$1', [user.id]);
    await client.query('UPDATE llm_logs SET user_id=NULL WHERE user_id=$1', [user.id]);
    await client.query('UPDATE contact_messages SET user_id=NULL WHERE user_id=$1', [user.id]);
    await client.query('DELETE FROM users WHERE id=$1', [user.id]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  clearSession();
}

/** Lista os últimos N LLM-calls do próprio usuário (audit log). */
export async function listOwnLlmLogs(userId: number, limit = 50) {
  const cap = Math.min(Math.max(limit, 1), 200);
  return query<{
    id: string;
    project_id: number | null;
    model: string | null;
    prompt_chars: number;
    response_chars: number;
    tokens: number | null;
    latency_ms: number;
    status: string;
    flags: string[];
    created_at: string;
  }>(
    `SELECT id, project_id, model, prompt_chars, response_chars, tokens,
            latency_ms, status, flags, created_at
       FROM llm_logs
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [userId, cap],
  );
}
