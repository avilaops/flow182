import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryMock = vi.fn();
const queryOneMock = vi.fn();

vi.mock('@/infra/db', () => ({
  query: (...args: unknown[]) => queryMock(...args),
  queryOne: (...args: unknown[]) => queryOneMock(...args),
}));

import {
  appendMessage,
  archiveConversation,
  createConversation,
  getConversation,
  isUuid,
  listConversations,
  listMessages,
  setConversationTitle,
} from './store';

const UUID = '11111111-2222-3333-4444-555555555555';

beforeEach(() => {
  queryMock.mockReset();
  queryOneMock.mockReset();
});

describe('isUuid', () => {
  it('aceita UUID v4 válido', () => {
    expect(isUuid(UUID)).toBe(true);
  });
  it('rejeita string vazia / não-uuid', () => {
    expect(isUuid('abc')).toBe(false);
    expect(isUuid('')).toBe(false);
    expect(isUuid(null)).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
});

describe('createConversation', () => {
  it('chama INSERT com defaults e retorna row', async () => {
    queryOneMock.mockResolvedValueOnce({
      id: UUID,
      user_id: 'u1',
      app: 'flow182',
      mode: 'ask',
      title: null,
      created_at: 'now',
      updated_at: 'now',
      archived_at: null,
    });
    const row = await createConversation({ userId: 'u1', app: 'flow182', mode: 'ask' });
    expect(row.id).toBe(UUID);
    expect(queryOneMock).toHaveBeenCalledOnce();
    const sql = queryOneMock.mock.calls[0][0] as string;
    const params = queryOneMock.mock.calls[0][1] as unknown[];
    expect(sql).toContain('INSERT INTO ai_conversations');
    expect(params).toEqual(['u1', 'flow182', 'ask', null]);
  });

  it('userId undefined vira NULL no insert', async () => {
    queryOneMock.mockResolvedValueOnce({ id: UUID, user_id: null });
    await createConversation({ app: 'platform', mode: 'edit', title: 't' });
    expect(queryOneMock.mock.calls[0][1]).toEqual([null, 'platform', 'edit', 't']);
  });

  it('lança se DB retorna null', async () => {
    queryOneMock.mockResolvedValueOnce(null);
    await expect(createConversation({ app: 'a', mode: 'ask' })).rejects.toThrow(
      'createConversation_failed',
    );
  });
});

describe('getConversation', () => {
  it('retorna null para id não-uuid sem ir no DB', async () => {
    const r = await getConversation('not-uuid');
    expect(r).toBeNull();
    expect(queryOneMock).not.toHaveBeenCalled();
  });

  it('aplica ownership: user diferente vira null', async () => {
    queryOneMock.mockResolvedValueOnce({ id: UUID, user_id: 'owner' });
    const r = await getConversation(UUID, 'outro');
    expect(r).toBeNull();
  });

  it('retorna row se userId bate', async () => {
    queryOneMock.mockResolvedValueOnce({ id: UUID, user_id: 'me' });
    const r = await getConversation(UUID, 'me');
    expect(r?.id).toBe(UUID);
  });

  it('retorna row se user_id no DB é NULL (anônimo)', async () => {
    queryOneMock.mockResolvedValueOnce({ id: UUID, user_id: null });
    const r = await getConversation(UUID, 'qualquer');
    expect(r?.id).toBe(UUID);
  });
});

describe('listConversations', () => {
  it('filtra por userId e exclui arquivadas por default', async () => {
    queryMock.mockResolvedValueOnce([{ id: UUID }]);
    await listConversations({ userId: 'u1' });
    const sql = queryMock.mock.calls[0][0] as string;
    const params = queryMock.mock.calls[0][1] as unknown[];
    expect(sql).toContain('user_id = $1');
    expect(sql).toContain('archived_at IS NULL');
    expect(sql).toContain('LIMIT 50');
    expect(params).toEqual(['u1']);
  });

  it('limit é clampado a [1, 200]', async () => {
    queryMock.mockResolvedValue([]);
    await listConversations({ limit: 9999 });
    expect((queryMock.mock.calls[0][0] as string)).toContain('LIMIT 200');
    queryMock.mockClear();
    await listConversations({ limit: 0 });
    expect((queryMock.mock.calls[0][0] as string)).toContain('LIMIT 1');
  });

  it('includeArchived=true não filtra archived_at', async () => {
    queryMock.mockResolvedValueOnce([]);
    await listConversations({ userId: 'u1', includeArchived: true });
    const sql = queryMock.mock.calls[0][0] as string;
    expect(sql).not.toContain('archived_at IS NULL');
  });
});

describe('appendMessage', () => {
  it('insere e atualiza updated_at', async () => {
    queryOneMock.mockResolvedValueOnce({
      id: 'msg1',
      conversation_id: UUID,
      role: 'user',
      content: 'oi',
      meta: null,
      created_at: 'now',
    });
    queryMock.mockResolvedValueOnce([]);
    const row = await appendMessage({
      conversationId: UUID,
      role: 'user',
      content: 'oi',
    });
    expect(row.id).toBe('msg1');
    expect(queryOneMock.mock.calls[0][0]).toContain('INSERT INTO ai_messages');
    expect(queryMock.mock.calls[0][0]).toContain('UPDATE ai_conversations');
  });
});

describe('listMessages', () => {
  it('retorna [] para id inválido', async () => {
    const r = await listMessages('xx');
    expect(r).toEqual([]);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('usa ORDER BY created_at ASC', async () => {
    queryMock.mockResolvedValueOnce([{ id: 'm1' }]);
    await listMessages(UUID);
    expect((queryMock.mock.calls[0][0] as string)).toContain('ORDER BY created_at ASC');
  });
});

describe('archiveConversation', () => {
  it('false para id inválido', async () => {
    expect(await archiveConversation('xx')).toBe(false);
  });
  it('true quando UPDATE retorna row', async () => {
    queryMock.mockResolvedValueOnce([{ id: UUID }]);
    expect(await archiveConversation(UUID, 'u1')).toBe(true);
    const sql = queryMock.mock.calls[0][0] as string;
    expect(sql).toContain('archived_at = NOW()');
    expect(sql).toContain('user_id = $2');
  });
  it('false quando UPDATE não casa', async () => {
    queryMock.mockResolvedValueOnce([]);
    expect(await archiveConversation(UUID, 'u1')).toBe(false);
  });
});

describe('setConversationTitle', () => {
  it('trunca titulo a 200 chars', async () => {
    queryMock.mockResolvedValueOnce([]);
    await setConversationTitle(UUID, 'a'.repeat(500));
    const params = queryMock.mock.calls[0][1] as unknown[];
    expect((params[1] as string).length).toBe(200);
  });

  it('ignora id inválido', async () => {
    await setConversationTitle('xx', 'x');
    expect(queryMock).not.toHaveBeenCalled();
  });
});
