/**
 * sendWithContext — açúcar: buildContext(req) + injeta system message + delega ao gateway.
 *
 * Apps que QUEREM o pipeline completo (Security/RAG/MCP/Memory) usam isto.
 * Apps que já vêm com `messages` prontos continuam usando `aiGateway.send()`.
 *
 * Não muda o gateway: zero risco de regressão na Fase B1.
 */

import type { AIMessage, AIRequest, AIResponse } from '../layer/types';
import { aiGateway } from '../layer/gateway';
import { emitAuditEvent } from '../security/audit';
import { costFor, estimateTokens } from '../observability/pricing';
import { buildContext } from './builder';
import { compileFullSystemMessage } from './prompt-compiler';
import type { BuildContextOptions, BuiltContext } from './types';

export type SendWithContextResult = AIResponse & {
  context: BuiltContext;
};

/**
 * Monta contexto e envia ao gateway.
 *
 * Comportamento:
 * - Constrói `BuiltContext` via `buildContext(req, opts)`.
 * - Substitui (ou prepend) a system message do `req.messages` pela compilada
 *   (persona + memória + RAG + tools).
 * - Mantém demais mensagens (`user`/`assistant`) intactas.
 * - Devolve `AIResponse` + `context` para auditoria/observabilidade.
 */
export async function sendWithContext(
  req: AIRequest,
  opts: BuildContextOptions = {},
): Promise<SendWithContextResult> {
  const tStart = Date.now();
  const context = await buildContext(req, opts);
  const systemContent = compileFullSystemMessage(context);

  const nonSystem = req.messages.filter((m) => m.role !== 'system');
  const messages: AIMessage[] = [
    { role: 'system', content: systemContent },
    ...nonSystem,
  ];

  let res: AIResponse;
  try {
    res = await aiGateway.send({ ...req, messages });
  } catch (err) {
    const e = err instanceof Error ? err.message : String(err);
    try {
      emitAuditEvent({
        kind: 'ai.gateway.send',
        app: req.app,
        userId: req.userId,
        mode: req.mode,
        scopes: context.meta.scopes,
        tools: context.tools.map((t) => t.name),
        ragHits: context.ragChunks.length,
        latencyMs: Date.now() - tStart,
        ok: false,
        error: e,
      });
    } catch {
      /* ignore */
    }
    throw err;
  }

  try {
    const tokens =
      typeof res.tokens === 'number' && res.tokens > 0
        ? res.tokens
        : estimateTokens(systemContent + nonSystem.map((m) => m.content).join('\n')) +
          estimateTokens(res.content);
    emitAuditEvent({
      kind: 'ai.gateway.send',
      app: req.app,
      userId: req.userId,
      mode: req.mode,
      scopes: context.meta.scopes,
      tools: context.tools.map((t) => t.name),
      ragHits: context.ragChunks.length,
      latencyMs: res.latencyMs ?? Date.now() - tStart,
      provider: res.provider,
      model: res.model,
      tokens,
      costUsd: costFor(res.provider, res.model, tokens),
      ok: true,
    });
  } catch {
    /* ignore */
  }

  return { ...res, context };
}
