/**
 * Context Builder — pipeline canônico.
 *
 * Implementa §6 de `docs/AI/CONTEXT_BUILDER.md`:
 *   Security → RAG → MCP → Memory → Prompt Compiler → BuiltContext
 *
 * Cada passo isolado e testável. Stubs em B2; substituídos por
 * implementações reais nas Fases 02/03/11/29.
 */

import type { AIRequest } from '../layer/types';
import { emitAuditEvent } from '../security/audit';
import { resolveSecurity } from './security';
import { ragSearch } from './rag';
import { listAllowedTools } from './mcp';
import { memoryRecent } from './memory';
import { compileSystemPrompt } from './prompt-compiler';
import type { BuildContextOptions, BuiltContext } from './types';

const TOPK_BY_MODE = { ask: 6, edit: 6, agent: 12 } as const;

export async function buildContext(
  req: AIRequest,
  opts: BuildContextOptions = {},
): Promise<BuiltContext> {
  // 1. Security — única porta de autorização.
  const security = await resolveSecurity(req);

  // Determina query: opção explícita OU última mensagem do user.
  const lastUser = [...req.messages].reverse().find((m) => m.role === 'user');
  const query = opts.query ?? lastUser?.content ?? '';

  const topK = opts.topK ?? TOPK_BY_MODE[req.mode];

  // 2/3/4 em paralelo — todos respeitam allowedScopes/allowedTools.
  const [ragChunks, memory] = await Promise.all([
    ragSearch(query, { scopes: security.allowedScopes, topK }),
    memoryRecent(req.userId, { scopes: security.allowedScopes }),
  ]);
  const tools = listAllowedTools(security.allowedTools);

  // 5. Prompt Compiler.
  const systemPrompt = compileSystemPrompt(req.app, req.mode);

  const ctx: BuiltContext = {
    systemPrompt,
    userPrompt: query,
    ragChunks,
    tools,
    memory,
    meta: {
      app: req.app,
      userId: req.userId,
      mode: req.mode,
      scopes: security.allowedScopes,
    },
  };

  // 6. Audit (fire-and-forget — nunca bloqueia o pipeline).
  try {
    emitAuditEvent({
      kind: 'ai.context.built',
      app: req.app,
      userId: req.userId,
      mode: req.mode,
      scopes: security.allowedScopes,
      tools: tools.map((t) => t.name),
      ragHits: ragChunks.length,
      query,
      ok: true,
    });
  } catch {
    // ignore — audit não pode quebrar fluxo
  }

  return ctx;
}
