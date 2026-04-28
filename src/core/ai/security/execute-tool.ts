/**
 * executeTool — RE-VALIDA permissão da tool antes de chamar handler.
 *
 * Defesa em profundidade: mesmo que MCP tenha listado tool autorizada,
 * NESTE PONTO checamos novamente contra o `BuiltContext.tools` que veio
 * da Security. Bloqueio aqui é o último guard antes da execução.
 *
 * Conforme `docs/AI/REGRAS.md §3`: o modelo NUNCA executa tool fora da
 * allowlist; se sugerir, esta função lança.
 */

import { getToolHandler } from './tool-handler';
import { emitAuditEvent } from './audit';
import type { BuiltContext } from '../context/types';

export class ToolNotAllowedError extends Error {
  readonly code = 'AI_TOOL_NOT_ALLOWED';
  constructor(public toolName: string) {
    super(`Tool not in allowlist: ${toolName}`);
  }
}

export class ToolHandlerNotFoundError extends Error {
  readonly code = 'AI_TOOL_HANDLER_NOT_FOUND';
  constructor(public toolName: string) {
    super(`No handler registered for tool: ${toolName}`);
  }
}

export async function executeTool<I = unknown, O = unknown>(
  name: string,
  input: I,
  ctx: BuiltContext,
): Promise<O> {
  const allowed = ctx.tools.some((t) => t.name === name);
  if (!allowed) {
    emitAuditEvent({
      kind: 'ai.tool.execute',
      app: ctx.meta.app,
      userId: ctx.meta.userId,
      mode: ctx.meta.mode,
      scopes: ctx.meta.scopes,
      tools: ctx.tools.map((t) => t.name),
      ragHits: ctx.ragChunks.length,
      ok: false,
      error: `not_allowed:${name}`,
    });
    throw new ToolNotAllowedError(name);
  }
  const handler = getToolHandler(name);
  if (!handler) {
    emitAuditEvent({
      kind: 'ai.tool.execute',
      app: ctx.meta.app,
      userId: ctx.meta.userId,
      mode: ctx.meta.mode,
      scopes: ctx.meta.scopes,
      tools: ctx.tools.map((t) => t.name),
      ragHits: ctx.ragChunks.length,
      ok: false,
      error: `handler_not_found:${name}`,
    });
    throw new ToolHandlerNotFoundError(name);
  }
  const t0 = Date.now();
  try {
    const out = await handler(input);
    emitAuditEvent({
      kind: 'ai.tool.execute',
      app: ctx.meta.app,
      userId: ctx.meta.userId,
      mode: ctx.meta.mode,
      scopes: ctx.meta.scopes,
      tools: [name],
      ragHits: ctx.ragChunks.length,
      latencyMs: Date.now() - t0,
      ok: true,
    });
    return out as O;
  } catch (e) {
    emitAuditEvent({
      kind: 'ai.tool.execute',
      app: ctx.meta.app,
      userId: ctx.meta.userId,
      mode: ctx.meta.mode,
      scopes: ctx.meta.scopes,
      tools: [name],
      ragHits: ctx.ragChunks.length,
      latencyMs: Date.now() - t0,
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    });
    throw e;
  }
}
