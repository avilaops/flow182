import { describe, expect, it } from 'vitest';

import { parseChatBody } from './parse-body';

describe('parseChatBody', () => {
  it('aceita body com query (single-shot)', () => {
    const r = parseChatBody({ query: 'oi' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.body.messages).toEqual([{ role: 'user', content: 'oi' }]);
    expect(r.body.app).toBe('flow182');
    expect(r.body.mode).toBe('ask');
  });

  it('aceita body com messages[] (multi-turn)', () => {
    const r = parseChatBody({
      app: 'platform',
      mode: 'edit',
      messages: [
        { role: 'user', content: 'a' },
        { role: 'assistant', content: 'b' },
        { role: 'user', content: 'c' },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.body.messages).toHaveLength(3);
    expect(r.body.app).toBe('platform');
    expect(r.body.mode).toBe('edit');
  });

  it('prefere messages[] quando ambos vêm', () => {
    const r = parseChatBody({
      query: 'ignorado',
      messages: [{ role: 'user', content: 'real' }],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.body.messages).toEqual([{ role: 'user', content: 'real' }]);
  });

  it('rejeita body vazio', () => {
    const r = parseChatBody(null);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(400);
    expect(r.error).toBe('invalid_body');
  });

  it('rejeita query em branco sem messages', () => {
    const r = parseChatBody({ query: '   ' });
    expect(r.ok).toBe(false);
  });

  it('rejeita messages[] vazio', () => {
    const r = parseChatBody({ messages: [] });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toBe('invalid_messages');
  });

  it('rejeita role inválida', () => {
    const r = parseChatBody({
      messages: [{ role: 'hacker', content: 'oi' }],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toBe('invalid_messages');
  });

  it('mode inválido cai em ask', () => {
    const r = parseChatBody({ query: 'x', mode: 'sudo' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.body.mode).toBe('ask');
  });
});
