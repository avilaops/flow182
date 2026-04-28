import { describe, it, expect, beforeEach } from 'vitest';

import {
  executeTool,
  ToolNotAllowedError,
  ToolHandlerNotFoundError,
} from './execute-tool';
import {
  registerToolHandler,
  _resetToolHandlers,
} from './tool-handler';
import { setAuditSink, _resetAuditSink, type AuditEvent } from './audit';
import type { BuiltContext } from '../context/types';

function makeCtx(toolNames: string[]): BuiltContext {
  return {
    systemPrompt: 'p',
    userPrompt: 'q',
    ragChunks: [],
    tools: toolNames.map((name) => ({ name, description: name, parameters: {} })),
    memory: [],
    meta: { app: 'flow182', userId: 'u1', mode: 'agent', scopes: ['public'] },
  };
}

describe('security/execute-tool', () => {
  let captured: AuditEvent[] = [];

  beforeEach(() => {
    _resetToolHandlers();
    captured = [];
    setAuditSink((e) => captured.push(e));
    return () => _resetAuditSink();
  });

  it('happy path: handler registrado + tool autorizada → executa', async () => {
    registerToolHandler('db.read', async (input: unknown) => ({ echo: input }));
    const ctx = makeCtx(['db.read']);
    const out = await executeTool('db.read', { id: 1 }, ctx);
    expect(out).toEqual({ echo: { id: 1 } });
    expect(captured.find((e) => e.ok)).toBeDefined();
  });

  it('tool fora da allowlist lança ToolNotAllowedError', async () => {
    registerToolHandler('admin.dangerous', async () => 'oops');
    const ctx = makeCtx(['db.read']); // não inclui admin.dangerous
    await expect(executeTool('admin.dangerous', {}, ctx)).rejects.toBeInstanceOf(
      ToolNotAllowedError,
    );
    expect(captured[0].ok).toBe(false);
    expect(captured[0].error).toMatch(/not_allowed/);
  });

  it('tool autorizada sem handler lança ToolHandlerNotFoundError', async () => {
    const ctx = makeCtx(['db.read']);
    await expect(executeTool('db.read', {}, ctx)).rejects.toBeInstanceOf(
      ToolHandlerNotFoundError,
    );
    expect(captured[0].error).toMatch(/handler_not_found/);
  });

  it('handler que lança propaga erro + audit ok=false', async () => {
    registerToolHandler('db.read', async () => {
      throw new Error('boom');
    });
    const ctx = makeCtx(['db.read']);
    await expect(executeTool('db.read', {}, ctx)).rejects.toThrow('boom');
    expect(captured[0].ok).toBe(false);
    expect(captured[0].error).toMatch(/boom/);
  });

  it('mede latencyMs em sucesso', async () => {
    registerToolHandler('slow', async () => {
      await new Promise((r) => setTimeout(r, 5));
      return 'ok';
    });
    const ctx = makeCtx(['slow']);
    await executeTool('slow', {}, ctx);
    expect(captured[0].latencyMs).toBeGreaterThanOrEqual(0);
  });
});
