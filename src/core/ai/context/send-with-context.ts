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
  const context = await buildContext(req, opts);
  const systemContent = compileFullSystemMessage(context);

  const nonSystem = req.messages.filter((m) => m.role !== 'system');
  const messages: AIMessage[] = [
    { role: 'system', content: systemContent },
    ...nonSystem,
  ];

  const res = await aiGateway.send({ ...req, messages });
  return { ...res, context };
}
