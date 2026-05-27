/**
 * Audit log — emite evento estruturado por chamada do Context Builder.
 *
 * Conforme `docs/AI/REGRAS.md §7`: toda decisão da IA é auditável.
 * Eventos são emitidos via `console.info` em formato JSON (line-delimited)
 * para facilitar shipping para qualquer log collector.
 *
 * O `query` é redactado via PII antes de logar.
 */

import type { AIMode } from '../layer/types';
import type { Scope } from '../context/types';
import { redactPII } from './pii';

export type AuditEvent = {
  ts: string; // ISO
  kind: 'ai.context.built' | 'ai.gateway.send' | 'ai.tool.execute';
  app: string;
  userId?: string;
  mode: AIMode;
  scopes: Scope[];
  tools: string[];
  ragHits: number;
  query?: string; // já redactado
  latencyMs?: number;
  provider?: string;
  model?: string;
  ok: boolean;
  error?: string;
  /** Tokens totais consumidos (prompt+completion) quando conhecidos/estimados. */
  tokens?: number | null;
  /** Custo estimado em USD baseado em pricing por modelo. 0 para modelos locais. */
  costUsd?: number | null;
};

export type AuditSink = (event: AuditEvent) => void;

let sink: AuditSink = (event) => {
  // eslint-disable-next-line no-console
  console.info('[ai.audit]', JSON.stringify(event));
};

export function setAuditSink(s: AuditSink): void {
  sink = s;
}

export function _resetAuditSink(): void {
  sink = (event) => {
    // eslint-disable-next-line no-console
    console.info('[ai.audit]', JSON.stringify(event));
  };
}

export function emitAuditEvent(input: Omit<AuditEvent, 'ts' | 'query'> & { query?: string }): void {
  const event: AuditEvent = {
    ts: new Date().toISOString(),
    ...input,
    query: input.query !== undefined ? redactPII(input.query) : undefined,
  };
  try {
    sink(event);
  } catch {
    // Sink não pode quebrar o fluxo. Engole erros silenciosamente.
  }
}
