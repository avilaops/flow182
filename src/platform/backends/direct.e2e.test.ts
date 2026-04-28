/**
 * Smoke test e2e do DirectBackend → aiGateway → Provider real.
 *
 * Só roda quando `RUN_E2E=1`. CI normal (`npm test`) pula este arquivo.
 * Comando: `RUN_E2E=1 npx vitest run src/platform/backends/direct.e2e.test.ts`
 *          (PowerShell: `$env:RUN_E2E=1; npx vitest run ...`)
 *
 * Valida o caminho completo:
 *   DirectBackend.complete()
 *     → aiGateway.send()
 *       → Router.decide()
 *         → Registry.getProvider()
 *           → OllamaProvider.chat() → Ollama Desktop (real)
 *
 * Carrega `.env.local` / `.env` manualmente (vitest não faz isso por
 * default). Se `AI_FALLBACK_PROVIDERS=groq` estiver setado e Ollama
 * falhar (ex.: memória insuficiente), o gateway cai automaticamente
 * para Groq — exatamente o comportamento de produção.
 */

import 'server-only';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';

import { DirectBackend } from './direct';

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

d('DirectBackend (e2e — Ollama real)', () => {
  beforeAll(() => {
    loadEnv();
  });

  const backend = new DirectBackend();

  it('capability=fast → resposta válida', async () => {
    const t0 = Date.now();
    const r = await backend.complete({
      messages: [{ role: 'user', content: 'Diga apenas: "ok"' }],
      capability: 'fast',
    });
    const ms = Date.now() - t0;
    console.log(`    ↳ fast: ${ms}ms · model=${r.modelUsed} · tokens=${r.totalTokens ?? '?'}`);
    expect(typeof r.content).toBe('string');
    expect(r.content.length).toBeGreaterThan(0);
    expect(typeof r.modelUsed).toBe('string');
  }, 60_000);

  it('capability=cheap → resposta válida', async () => {
    const t0 = Date.now();
    const r = await backend.complete({
      messages: [{ role: 'user', content: 'Diga apenas: "ok"' }],
      capability: 'cheap',
    });
    const ms = Date.now() - t0;
    console.log(`    ↳ cheap: ${ms}ms · model=${r.modelUsed} · tokens=${r.totalTokens ?? '?'}`);
    expect(r.content.length).toBeGreaterThan(0);
  }, 60_000);

  it('capability=quality → resposta mais longa (mode:agent)', async () => {
    const t0 = Date.now();
    const r = await backend.complete({
      messages: [{ role: 'user', content: 'Liste 2 boas práticas REST.' }],
      capability: 'quality',
    });
    const ms = Date.now() - t0;
    console.log(`    ↳ quality: ${ms}ms · model=${r.modelUsed} · tokens=${r.totalTokens ?? '?'}`);
    expect(r.content.length).toBeGreaterThan(20);
  }, 120_000);
});
