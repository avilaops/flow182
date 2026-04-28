import { describe, it, expect, beforeEach } from 'vitest';

import {
  resolveSecurity,
  setSecurityResolver,
  _resetSecurityResolver,
  DefaultSecurityResolver,
} from './security';
import type { AIRequest } from '../layer/types';

const baseReq: AIRequest = {
  app: 'flow182',
  userId: 'u1',
  mode: 'ask',
  messages: [{ role: 'user', content: 'oi' }],
};

describe('context/security', () => {
  beforeEach(() => _resetSecurityResolver());

  it('default: public + app:{app} + user:{userId}', async () => {
    const r = await resolveSecurity(baseReq);
    expect(r.allowedScopes).toContain('public');
    expect(r.allowedScopes).toContain('app:flow182');
    expect(r.allowedScopes).toContain('user:u1');
    expect(r.allowedTools).toEqual([]);
  });

  it('default: sem userId não inclui escopo user:*', async () => {
    const r = await resolveSecurity({ ...baseReq, userId: undefined });
    expect(r.allowedScopes.find((s) => s.startsWith('user:'))).toBeUndefined();
  });

  it('setSecurityResolver substitui o ativo', async () => {
    setSecurityResolver({
      async resolve() {
        return { allowedScopes: ['admin'], allowedTools: ['db.read'] };
      },
    });
    const r = await resolveSecurity(baseReq);
    expect(r.allowedScopes).toEqual(['admin']);
    expect(r.allowedTools).toEqual(['db.read']);
  });

  it('_resetSecurityResolver restaura DefaultSecurityResolver', async () => {
    setSecurityResolver({
      async resolve() {
        return { allowedScopes: ['admin'], allowedTools: [] };
      },
    });
    _resetSecurityResolver();
    const r = await resolveSecurity(baseReq);
    expect(r.allowedScopes).toContain('public');
  });

  it('DefaultSecurityResolver é instanciável', async () => {
    const sr = new DefaultSecurityResolver();
    const r = await sr.resolve(baseReq);
    expect(r.allowedScopes.length).toBeGreaterThanOrEqual(2);
  });
});
