/**
 * MCP (stub) — registry de tools disponíveis ao modelo.
 *
 * Skeleton para Fase B2. Fase 03 implementa execução real (function call →
 * server endpoint com auth). Contrato: `list({ allowedTools })` devolve
 * APENAS tools permitidas. Builder NUNCA expõe tool fora da allowlist.
 */

import type { ToolSpec } from './types';

const registry = new Map<string, ToolSpec>();

export function registerTool(tool: ToolSpec): void {
  if (registry.has(tool.name)) {
    throw new Error(`[ai/mcp] tool already registered: ${tool.name}`);
  }
  registry.set(tool.name, tool);
}

export function unregisterTool(name: string): void {
  registry.delete(name);
}

export function _resetToolRegistry(): void {
  registry.clear();
}

export function listAllTools(): ToolSpec[] {
  return [...registry.values()];
}

/** Lista tools cruzando registry com `allowedTools` da Security. */
export function listAllowedTools(allowedTools: string[]): ToolSpec[] {
  if (allowedTools.length === 0) return [];
  const allow = new Set(allowedTools);
  return [...registry.values()].filter((t) => allow.has(t.name));
}
