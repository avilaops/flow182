/**
 * streamWithContext — versão streaming de sendWithContext.
 *
 * Constrói o `BuiltContext`, injeta o system message compilado e delega
 * ao `aiGateway.stream()`. Retorna um async iterator de chunks
 * `{delta, done}` + entrega o `BuiltContext` ao `onContext` antes do
 * primeiro chunk (para auditoria e UI mostrar metadados).
 *
 * Conforme `docs/AI/CAMADAS.md`: streaming não muda contrato, apenas
 * formato de entrega.
 */

import type { AIMessage, AIRequest, AIStreamChunk } from '../layer/types';
import { aiGateway } from '../layer/gateway';
import { emitAuditEvent } from '../security/audit';
import { costFor, estimateTokens } from '../observability/pricing';
import { buildContext } from './builder';
import { compileFullSystemMessage } from './prompt-compiler';
import type { BuildContextOptions, BuiltContext } from './types';

export type StreamWithContextOptions = BuildContextOptions & {
  /** Callback chamado UMA vez antes do primeiro chunk com o contexto montado. */
  onContext?: (ctx: BuiltContext) => void;
};

export async function* streamWithContext(
  req: AIRequest,
  opts: StreamWithContextOptions = {},
): AsyncIterable<AIStreamChunk> {
  const tStart = Date.now();
  const context = await buildContext(req, opts);
  opts.onContext?.(context);

  const systemContent = compileFullSystemMessage(context);
  const nonSystem = req.messages.filter((m) => m.role !== 'system');
  const messages: AIMessage[] = [
    { role: 'system', content: systemContent },
    ...nonSystem,
  ];

  let totalDelta = 0;
  let done = false;
  try {
    for await (const chunk of aiGateway.stream({ ...req, messages })) {
      totalDelta += chunk.delta.length;
      if (chunk.done) done = true;
      yield chunk;
    }
  } finally {
    try {
      const provider = req.override?.provider ?? process.env.AI_PROVIDER ?? 'ollama';
      const model =
        req.override?.model ??
        (provider === 'ollama'
          ? process.env.OLLAMA_MODEL ?? 'gemma4:31b-cloud'
          : provider === 'groq'
          ? process.env.GROQ_MODEL ?? 'llama-3.1-8b-instant'
          : 'unknown');
      // Estimativa de tokens: prompt = system+messages, completion = bytes streamados.
      const promptText =
        systemContent + nonSystem.map((m) => m.content).join('\n');
      const tokens = estimateTokens(promptText) + Math.ceil(totalDelta / 4);
      const costUsd = costFor(provider, model, tokens);
      emitAuditEvent({
        kind: 'ai.gateway.send',
        app: req.app,
        userId: req.userId,
        mode: req.mode,
        scopes: context.meta.scopes,
        tools: context.tools.map((t) => t.name),
        ragHits: context.ragChunks.length,
        latencyMs: Date.now() - tStart,
        provider,
        model,
        tokens,
        costUsd,
        ok: done,
        error: done ? undefined : `stream_aborted:bytes=${totalDelta}`,
      });
    } catch {
      // ignore
    }
  }
}
