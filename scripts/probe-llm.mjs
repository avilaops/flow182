#!/usr/bin/env node
/**
 * Probe LLM — valida o stack real de IA end-to-end.
 *
 * Cobre, por provider registrado:
 *   - healthcheck (conexão)
 *   - chat() simples
 *   - chatStream() contando chunks
 *   - 3 modos canônicos (ask / edit / agent) com tamanhos diferentes
 *
 * Saída: tabelas de latência por provider + resumo `N/M ✅`.
 * Exit code: 0 se todos passaram, 1 caso contrário.
 *
 * Não importa o layer TS — testa o backend real (Ollama HTTP / Groq SDK)
 * com os mesmos contratos. Se isso passa, o layer também passa.
 *
 * Uso: `npm run probe:llm`
 *      `npm run probe:llm -- --only=ollama`
 *      `npm run probe:llm -- --only=groq`
 */

import 'node:fs';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Mini .env loader (sem dependência externa). Lê .env.local depois .env,
// só seta o que ainda não está no process.env.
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
loadEnv();

const args = process.argv.slice(2);
const onlyArg = args.find((a) => a.startsWith('--only='));
const ONLY = onlyArg ? onlyArg.slice('--only='.length) : null;
const RUN_FALLBACK = args.includes('--fallback');

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const OLLAMA_API_KEY = process.env.OLLAMA_API_KEY || '';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'gemma3:4b';
const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';

const MODES = {
  ask: { temperature: 0.4, maxTokens: 256, prompt: 'Responda em uma frase: o que é HTTP?' },
  edit: { temperature: 0.5, maxTokens: 512, prompt: 'Adicione TypeScript a: function add(a, b) { return a + b }' },
  agent: { temperature: 0.6, maxTokens: 1024, prompt: 'Liste 3 passos para criar um endpoint REST seguro.' },
};

// ────────────────────────────────────────────────────────────────────
// Pretty print
// ────────────────────────────────────────────────────────────────────

const c = {
  reset: '\x1b[0m', dim: '\x1b[2m', bold: '\x1b[1m',
  green: '\x1b[32m', red: '\x1b[31m', yellow: '\x1b[33m', cyan: '\x1b[36m',
};

function ok(msg) { return `${c.green}✓${c.reset} ${msg}`; }
function fail(msg) { return `${c.red}✗${c.reset} ${msg}`; }
function header(msg) { return `\n${c.bold}${c.cyan}━━━ ${msg} ━━━${c.reset}\n`; }

// ────────────────────────────────────────────────────────────────────
// Ollama HTTP client
// ────────────────────────────────────────────────────────────────────

async function ollamaHealth() {
  try {
    const r = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      cache: 'no-store',
      headers: OLLAMA_API_KEY ? { Authorization: `Bearer ${OLLAMA_API_KEY}` } : {},
      signal: AbortSignal.timeout(3_000),
    });
    if (!r.ok) return { ok: false, detail: `HTTP ${r.status}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, detail: e.message || 'fetch failed' };
  }
}

async function ollamaChat({ model, messages, temperature, maxTokens, stream = false }) {
  const r = await fetch(`${OLLAMA_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(OLLAMA_API_KEY ? { Authorization: `Bearer ${OLLAMA_API_KEY}` } : {}),
    },
    body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, stream }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`HTTP ${r.status}: ${txt.slice(0, 200)}`);
  }
  return r;
}

async function ollamaChatNonStream(opts) {
  const r = await ollamaChat({ ...opts, stream: false });
  const j = await r.json();
  return {
    content: j?.choices?.[0]?.message?.content || '',
    tokens: j?.usage?.total_tokens ?? null,
  };
}

async function ollamaChatStream(opts) {
  const r = await ollamaChat({ ...opts, stream: true });
  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let chunks = 0;
  let content = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const payload = t.slice(5).trim();
      if (payload === '[DONE]') return { content, chunks };
      try {
        const j = JSON.parse(payload);
        const d = j?.choices?.[0]?.delta?.content ?? '';
        if (d) { content += d; chunks++; }
      } catch { /* ignore */ }
    }
  }
  return { content, chunks };
}

// ────────────────────────────────────────────────────────────────────
// Groq SDK client (lazy)
// ────────────────────────────────────────────────────────────────────

let _groq = null;
async function groqClient() {
  if (_groq) return _groq;
  const { default: Groq } = await import('groq-sdk');
  _groq = new Groq({ apiKey: GROQ_API_KEY });
  return _groq;
}

async function groqHealth() {
  if (!GROQ_API_KEY) return { ok: false, detail: 'GROQ_API_KEY not set' };
  try {
    const cli = await groqClient();
    const r = await cli.chat.completions.create({
      model: GROQ_MODEL,
      messages: [{ role: 'user', content: 'ping' }],
      max_tokens: 1,
    });
    return { ok: !!r };
  } catch (e) {
    return { ok: false, detail: e.message || 'sdk error' };
  }
}

async function groqChatNonStream({ model, messages, temperature, maxTokens }) {
  const cli = await groqClient();
  const r = await cli.chat.completions.create({
    model, messages, temperature, max_tokens: maxTokens, stream: false,
  });
  return {
    content: r?.choices?.[0]?.message?.content || '',
    tokens: r?.usage?.total_tokens ?? null,
  };
}

async function groqChatStream({ model, messages, temperature, maxTokens }) {
  const cli = await groqClient();
  const stream = await cli.chat.completions.create({
    model, messages, temperature, max_tokens: maxTokens, stream: true,
  });
  let chunks = 0;
  let content = '';
  for await (const chunk of stream) {
    const d = chunk?.choices?.[0]?.delta?.content ?? '';
    if (d) { content += d; chunks++; }
  }
  return { content, chunks };
}

// ────────────────────────────────────────────────────────────────────
// Probe runner
// ────────────────────────────────────────────────────────────────────

const PROVIDERS = {
  ollama: {
    label: 'Ollama',
    model: OLLAMA_MODEL,
    healthcheck: ollamaHealth,
    chat: ollamaChatNonStream,
    chatStream: ollamaChatStream,
    skipReason: () => null,
  },
  groq: {
    label: 'Groq',
    model: GROQ_MODEL,
    healthcheck: groqHealth,
    chat: groqChatNonStream,
    chatStream: groqChatStream,
    skipReason: () => (GROQ_API_KEY ? null : 'GROQ_API_KEY not set'),
  },
};

async function timed(fn) {
  const t0 = Date.now();
  try {
    const result = await fn();
    return { ms: Date.now() - t0, result, error: null };
  } catch (e) {
    return { ms: Date.now() - t0, result: null, error: e };
  }
}

async function runProvider(name) {
  const p = PROVIDERS[name];
  console.log(header(`${p.label} (model: ${p.model})`));

  const skip = p.skipReason();
  if (skip) {
    console.log(`${c.yellow}⊘ skipped${c.reset} ${c.dim}— ${skip}${c.reset}`);
    return { name, total: 0, passed: 0, results: [] };
  }

  const results = [];

  // 1. Healthcheck
  const h = await timed(() => p.healthcheck());
  const hOk = !!h.result?.ok;
  results.push({ test: 'healthcheck', ms: h.ms, ok: hOk, detail: hOk ? null : (h.result?.detail || h.error?.message) });
  console.log(hOk
    ? ok(`healthcheck ${c.dim}(${h.ms}ms)${c.reset}`)
    : fail(`healthcheck ${c.dim}(${h.ms}ms)${c.reset} — ${h.result?.detail || h.error?.message}`)
  );

  if (!hOk) {
    console.log(`${c.yellow}⊘ aborting remaining tests for ${p.label}${c.reset}`);
    return { name, total: 1, passed: 0, results };
  }

  // 2. chat() simples
  const chatRes = await timed(() => p.chat({
    model: p.model,
    messages: [{ role: 'user', content: 'Diga apenas: "ok"' }],
    temperature: 0.2,
    maxTokens: 32,
  }));
  const chatOk = !chatRes.error && chatRes.result?.content?.length > 0;
  results.push({ test: 'chat()', ms: chatRes.ms, ok: chatOk, detail: chatOk ? null : chatRes.error?.message });
  console.log(chatOk
    ? ok(`chat() ${c.dim}(${chatRes.ms}ms · tokens=${chatRes.result.tokens ?? '?'})${c.reset}`)
    : fail(`chat() ${c.dim}(${chatRes.ms}ms)${c.reset} — ${chatRes.error?.message}`)
  );

  // 3. chatStream()
  const streamRes = await timed(() => p.chatStream({
    model: p.model,
    messages: [{ role: 'user', content: 'Conte de 1 a 3.' }],
    temperature: 0.2,
    maxTokens: 64,
  }));
  const streamOk = !streamRes.error && streamRes.result?.chunks > 0;
  results.push({ test: 'chatStream()', ms: streamRes.ms, ok: streamOk, detail: streamOk ? null : streamRes.error?.message });
  console.log(streamOk
    ? ok(`chatStream() ${c.dim}(${streamRes.ms}ms · ${streamRes.result.chunks} chunks)${c.reset}`)
    : fail(`chatStream() ${c.dim}(${streamRes.ms}ms)${c.reset} — ${streamRes.error?.message}`)
  );

  // 4. 3 modos
  for (const [mode, cfg] of Object.entries(MODES)) {
    const r = await timed(() => p.chat({
      model: p.model,
      messages: [{ role: 'user', content: cfg.prompt }],
      temperature: cfg.temperature,
      maxTokens: cfg.maxTokens,
    }));
    const okMode = !r.error && r.result?.content?.length > 0;
    results.push({ test: `mode:${mode}`, ms: r.ms, ok: okMode, detail: okMode ? null : r.error?.message });
    console.log(okMode
      ? ok(`mode:${mode.padEnd(5)} ${c.dim}(${r.ms}ms)${c.reset}`)
      : fail(`mode:${mode.padEnd(5)} ${c.dim}(${r.ms}ms)${c.reset} — ${r.error?.message}`)
    );
  }

  const passed = results.filter((r) => r.ok).length;
  return { name, total: results.length, passed, results };
}

// ────────────────────────────────────────────────────────────────────
// Main
// ────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`${c.bold}AI Operating Layer — Probe${c.reset}`);
  console.log(`${c.dim}AI_PROVIDER=${process.env.AI_PROVIDER || '(unset)'} · OLLAMA_BASE_URL=${OLLAMA_BASE_URL}${c.reset}`);

  const targets = ONLY ? [ONLY] : Object.keys(PROVIDERS);
  for (const t of targets) {
    if (!PROVIDERS[t]) {
      console.error(`${c.red}unknown provider: ${t}${c.reset}`);
      process.exit(2);
    }
  }

  const summaries = [];
  for (const name of targets) {
    summaries.push(await runProvider(name));
  }

  // Fallback chain probe (opcional, --fallback). Simula primário falhando
  // com URL inválida e secundário (Groq) atendendo. Cobre o cenário do
  // Gateway.send() sem precisar importar o layer TS.
  let fallbackResult = null;
  if (RUN_FALLBACK) {
    console.log(header('Fallback chain (Ollama URL inválida → Groq)'));
    if (!GROQ_API_KEY) {
      console.log(`${c.yellow}⊘ skipped${c.reset} ${c.dim}— GROQ_API_KEY not set${c.reset}`);
    } else {
      const tChain = Date.now();
      const attempts = [];

      // 1. Ollama propositalmente errado → deve falhar rápido
      const t1 = Date.now();
      try {
        const r = await fetch('http://127.0.0.1:1/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'x', messages: [{ role: 'user', content: 'x' }] }),
          signal: AbortSignal.timeout(2_000),
        });
        attempts.push({ provider: 'ollama-bad', ms: Date.now() - t1, ok: r.ok });
      } catch (e) {
        attempts.push({ provider: 'ollama-bad', ms: Date.now() - t1, ok: false, error: e.message });
      }

      // 2. Groq como fallback → deve responder
      const t2 = Date.now();
      try {
        const out = await groqChatNonStream({
          model: GROQ_MODEL,
          messages: [{ role: 'user', content: 'Diga: ok' }],
          temperature: 0.2,
          maxTokens: 16,
        });
        attempts.push({ provider: 'groq', ms: Date.now() - t2, ok: !!out.content });
      } catch (e) {
        attempts.push({ provider: 'groq', ms: Date.now() - t2, ok: false, error: e.message });
      }

      const totalMs = Date.now() - tChain;
      const recovered = !attempts[0].ok && attempts[1]?.ok === true;
      fallbackResult = { ok: recovered, totalMs, attempts };

      for (const [i, a] of attempts.entries()) {
        const tag = `attempt[${i}] ${a.provider}`;
        console.log(a.ok
          ? ok(`${tag} ${c.dim}(${a.ms}ms)${c.reset}`)
          : fail(`${tag} ${c.dim}(${a.ms}ms)${c.reset} — ${a.error || 'no content'}`)
        );
      }
      console.log(recovered
        ? ok(`recovered via fallback ${c.dim}(total ${totalMs}ms)${c.reset}`)
        : fail(`fallback chain did not recover ${c.dim}(total ${totalMs}ms)${c.reset}`)
      );
    }
  }

  console.log(header('Resumo'));
  let allOk = true;
  for (const s of summaries) {
    if (s.total === 0) {
      console.log(`${c.yellow}⊘${c.reset} ${PROVIDERS[s.name].label} ${c.dim}— skipped${c.reset}`);
      continue;
    }
    const status = s.passed === s.total
      ? `${c.green}${s.passed}/${s.total} ✅${c.reset}`
      : `${c.red}${s.passed}/${s.total} ❌${c.reset}`;
    console.log(`${PROVIDERS[s.name].label.padEnd(8)} ${status}`);
    if (s.passed !== s.total) allOk = false;
  }

  if (fallbackResult) {
    const status = fallbackResult.ok
      ? `${c.green}recovered ✅${c.reset}`
      : `${c.red}failed ❌${c.reset}`;
    console.log(`${'Fallback'.padEnd(8)} ${status} ${c.dim}(${fallbackResult.totalMs}ms)${c.reset}`);
    if (!fallbackResult.ok) allOk = false;
  }

  console.log('');
  process.exit(allOk ? 0 : 1);
}

main().catch((e) => {
  console.error(`${c.red}fatal:${c.reset}`, e);
  process.exit(1);
});
