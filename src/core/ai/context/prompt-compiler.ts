/**
 * Prompt Compiler — gera o `systemPrompt` por (app, mode).
 *
 * Determinístico, puro, testável. Não acessa I/O. Substitua por templates
 * reais conforme `docs/Builder/CHAT_PLAYBOOK.md` evoluir.
 */

import type { AIMode } from '../layer/types';
import type { BuiltContext, MemoryEntry, RagChunk, ToolSpec } from './types';

const APP_PERSONAS: Record<string, string> = {
  flow182:
    'Você é o assistente do Flow182, plataforma de builder de apps com IA. Responda em PT-BR, objetivo, sem emoji.',
  platform:
    'Você é o assistente da AvilaOps Platform. Foco em diagnóstico, métricas e operação. Responda em PT-BR, técnico e direto.',
  internal:
    'Você é o assistente interno. Responda em PT-BR, conciso, sem floreios.',
};

const MODE_RULES: Record<AIMode, string> = {
  ask: 'Modo ASK: responda perguntas factuais. Cite fontes do contexto quando houver. Não invente dados.',
  edit: 'Modo EDIT: aplique alterações cirúrgicas. Mostre antes/depois quando útil. Não refatore o que não foi pedido.',
  agent:
    'Modo AGENT: planeje passos e use as ferramentas listadas quando necessário. Nunca execute fora da allowlist.',
};

/** Persona base por app + regras por modo. Não inclui RAG/tools (ficam no buildPrompt). */
export function compileSystemPrompt(app: string, mode: AIMode): string {
  const persona = APP_PERSONAS[app] ?? `Você é o assistente do app ${app}. Responda em PT-BR.`;
  const rules = MODE_RULES[mode];
  return `${persona}\n\n${rules}`;
}

/** Render dos chunks RAG num bloco textual estável (ordenado por score desc). */
export function renderRagChunks(chunks: RagChunk[]): string {
  if (chunks.length === 0) return '';
  const lines = chunks.map(
    (c, i) => `[${i + 1}] (${c.scope} · ${c.source} · score=${c.score.toFixed(2)})\n${c.content}`,
  );
  return `# Contexto recuperado\n${lines.join('\n\n')}`;
}

/** Render das tools como JSON Schema enxuto. */
export function renderToolList(tools: ToolSpec[]): string {
  if (tools.length === 0) return '';
  const items = tools.map((t) => `- ${t.name}: ${t.description}`);
  return `# Tools disponíveis\n${items.join('\n')}`;
}

/** Render da memória contextual. */
export function renderMemory(entries: MemoryEntry[]): string {
  if (entries.length === 0) return '';
  const items = entries.map((e) => `- (${e.kind}) ${e.content}`);
  return `# Memória relevante\n${items.join('\n')}`;
}

/**
 * Combina systemPrompt + RAG + tools + memory em um único system message.
 * Mantém ordem estável para cache/golden tests.
 */
export function compileFullSystemMessage(ctx: BuiltContext): string {
  const blocks = [
    ctx.systemPrompt,
    renderMemory(ctx.memory),
    renderRagChunks(ctx.ragChunks),
    renderToolList(ctx.tools),
  ].filter((b) => b.length > 0);
  return blocks.join('\n\n');
}
