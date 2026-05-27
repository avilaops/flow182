import type { AIMessage } from '@/core/ai/layer';

/**
 * Body aceito por /api/ai/chat e /api/ai/chat/stream.
 *
 * Duas formas (uma OU outra):
 *  - { query: string } — single-shot
 *  - { messages: AIMessage[] } — multi-turn (histórico)
 *
 * Em ambos os casos: pp?, userId?, mode?, model? opcionais.
 */
export type ChatRequestBody = {
  model?: string;
  app: string;
  userId?: string;
  mode: 'ask' | 'edit' | 'agent';
  messages: AIMessage[];
};

export type ParseResult =
  | { ok: true; body: ChatRequestBody }
  | { ok: false; status: number; error: string; expected?: string };

const VALID_ROLES: ReadonlyArray<AIMessage['role']> = ['system', 'user', 'assistant'];

function isMessage(x: unknown): x is AIMessage {
  if (!x || typeof x !== 'object') return false;
  const m = x as { role?: unknown; content?: unknown };
  return (
    typeof m.role === 'string' &&
    (VALID_ROLES as ReadonlyArray<string>).includes(m.role) &&
    typeof m.content === 'string'
  );
}

export function parseChatBody(raw: unknown): ParseResult {
  if (!raw || typeof raw !== 'object') {
    return {
      ok: false,
      status: 400,
      error: 'invalid_body',
      expected: '{ app?, userId?, mode?, model?, query | messages[] }',
    };
  }
  const b = raw as {
    model?: unknown;
    app?: unknown;
    userId?: unknown;
    mode?: unknown;
    query?: unknown;
    messages?: unknown;
  };

  let messages: AIMessage[];
  if (Array.isArray(b.messages)) {
    if (b.messages.length === 0 || !b.messages.every(isMessage)) {
      return {
        ok: false,
        status: 400,
        error: 'invalid_messages',
        expected: 'messages: [{role, content}, ...]',
      };
    }
    messages = b.messages as AIMessage[];
  } else if (typeof b.query === 'string' && b.query.trim().length > 0) {
    messages = [{ role: 'user', content: b.query }];
  } else {
    return {
      ok: false,
      status: 400,
      error: 'invalid_body',
      expected: '{ app?, userId?, mode?, model?, query | messages[] }',
    };
  }

  const app = typeof b.app === 'string' ? b.app : 'flow182';
  const userId = typeof b.userId === 'string' ? b.userId : undefined;
  const mode: ChatRequestBody['mode'] =
    b.mode === 'edit' || b.mode === 'agent' ? b.mode : 'ask';
  const model = typeof b.model === 'string' ? b.model : undefined;
  return { ok: true, body: { app, userId, mode, messages, model } };
}
