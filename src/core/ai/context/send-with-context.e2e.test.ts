/**
 * Smoke test e2e do sendWithContext → aiGateway → Provider real.
 *
 * Só roda quando `RUN_E2E=1`. Valida a pilha completa B2:
 *   buildContext (Security/RAG/MCP/Memory/PromptCompiler)
 *     → aiGateway.send → OllamaProvider.chat → Ollama Cloud
 *
 * Usa InMemoryRagSearcher para popular contexto e confirmar que ele
 * chega de fato no system message enviado ao modelo.
 */

import 'server-only';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import { sendWithContext } from './send-with-context';
import { setRagSearcher, _resetRagSearcher, InMemoryRagSearcher } from './rag';

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const p = resolve(process.cwd(), file);
    if (!existsSync(p)) continue;
    const text = readFileSync(p, 'utf8');
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
      if (!m) continue;
      const [, k, vRaw] = m;
      if (process.env[k] !== undefined) continue;
      const v = vRaw.replace(/^["'](.*)["']$/, '$1');
      process.env[k] = v;
    }
  }
}

const RUN = process.env.RUN_E2E === '1';
const d = RUN ? describe : describe.skip;

d('sendWithContext (e2e)', () => {
  beforeAll(() => {
    loadEnv();
    setRagSearcher(
      new InMemoryRagSearcher([
        {
          id: 'fact-1',
          scope: 'public',
          source: 'docs/AI/REGRAS.md',
          content: 'Flow182 trava a stack: Next.js + Postgres + Ollama. Modelo único: gemma4.',
          score: 0.95,
        },
      ]),
    );
  });

  afterAll(() => {
    _resetRagSearcher();
  });

  it('pipeline completo entrega contexto + resposta do provider real', async () => {
    const t0 = Date.now();
    const r = await sendWithContext({
      app: 'flow182',
      userId: 'e2e',
      mode: 'ask',
      messages: [
        { role: 'user', content: 'Qual a stack travada do Flow182? Responda em 1 linha.' },
      ],
    });
    const ms = Date.now() - t0;
    console.log(`    ↳ sendWithContext: ${ms}ms · provider=${r.provider} · model=${r.model} · ragHits=${r.context.ragChunks.length}`);

    expect(r.content.length).toBeGreaterThan(10);
    expect(r.context.ragChunks).toHaveLength(1);
    expect(r.context.meta.scopes).toContain('user:e2e');
  }, 120_000);
});
