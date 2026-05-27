import 'server-only';
import { query, queryOne } from '@/infra/db';

export type ConversationRow = {
  id: string;
  user_id: string | null;
  app: string;
  mode: string;
  title: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

export type MessageRow = {
  id: string;
  conversation_id: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  meta: Record<string, unknown> | null;
  created_at: string;
};

/**
 * Cria uma nova conversa e retorna a row.
 * `title` opcional — pode ser preenchido depois (ex: primeira mensagem do user).
 */
export async function createConversation(input: {
  userId?: string;
  app: string;
  mode: string;
  title?: string;
}): Promise<ConversationRow> {
  const row = await queryOne<ConversationRow>(
    `INSERT INTO ai_conversations (user_id, app, mode, title)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [input.userId ?? null, input.app, input.mode, input.title ?? null],
  );
  if (!row) throw new Error('createConversation_failed');
  return row;
}

/**
 * Garante que `conversationId` existe e pertence ao `userId` (se userId informado).
 * Retorna a row ou null. NÃO cria — caller decide.
 */
export async function getConversation(
  id: string,
  userId?: string,
): Promise<ConversationRow | null> {
  if (!isUuid(id)) return null;
  const row = await queryOne<ConversationRow>(
    `SELECT * FROM ai_conversations WHERE id = $1 LIMIT 1`,
    [id],
  );
  if (!row) return null;
  if (userId && row.user_id && row.user_id !== userId) return null;
  return row;
}

/**
 * Lista conversas do usuário ordenadas por updated_at DESC.
 * Limit default 50.
 */
export async function listConversations(input: {
  userId?: string;
  limit?: number;
  includeArchived?: boolean;
}): Promise<ConversationRow[]> {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
  const where: string[] = [];
  const params: unknown[] = [];
  if (input.userId !== undefined) {
    params.push(input.userId);
    where.push(`user_id = $${params.length}`);
  }
  if (!input.includeArchived) where.push('archived_at IS NULL');
  const sql = `
    SELECT * FROM ai_conversations
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY updated_at DESC
    LIMIT ${limit}
  `;
  return query<ConversationRow>(sql, params);
}

/**
 * Insere uma mensagem ligada a `conversationId`.
 * Atualiza `ai_conversations.updated_at` automaticamente.
 * Retorna a row inserida.
 */
export async function appendMessage(input: {
  conversationId: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  meta?: Record<string, unknown>;
}): Promise<MessageRow> {
  const row = await queryOne<MessageRow>(
    `INSERT INTO ai_messages (conversation_id, role, content, meta)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [input.conversationId, input.role, input.content, input.meta ?? null],
  );
  if (!row) throw new Error('appendMessage_failed');
  await query(
    `UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1`,
    [input.conversationId],
  );
  return row;
}

/**
 * Carrega histórico completo de uma conversa em ordem cronológica.
 */
export async function listMessages(conversationId: string): Promise<MessageRow[]> {
  if (!isUuid(conversationId)) return [];
  return query<MessageRow>(
    `SELECT * FROM ai_messages
     WHERE conversation_id = $1
     ORDER BY created_at ASC, id ASC`,
    [conversationId],
  );
}

/**
 * Soft-delete: marca archived_at = NOW(). Não remove mensagens.
 */
export async function archiveConversation(id: string, userId?: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const params: unknown[] = [id];
  let userClause = '';
  if (userId) {
    params.push(userId);
    userClause = ' AND user_id = $2';
  }
  const rows = await query<{ id: string }>(
    `UPDATE ai_conversations
     SET archived_at = NOW()
     WHERE id = $1${userClause}
     RETURNING id`,
    params,
  );
  return rows.length > 0;
}

/**
 * Atualiza título da conversa. Útil após primeira mensagem do user.
 */
export async function setConversationTitle(id: string, title: string): Promise<void> {
  if (!isUuid(id)) return;
  await query(
    `UPDATE ai_conversations SET title = $2, updated_at = NOW() WHERE id = $1`,
    [id, title.slice(0, 200)],
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(s: unknown): s is string {
  return typeof s === 'string' && UUID_RE.test(s);
}
