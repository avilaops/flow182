import 'server-only';
import { setAuditSink, type AuditEvent } from '@/core/ai/security';
import { aiStatsAuditSink } from './stats';

/**
 * Substitui o audit sink default por um combinado:
 * 1. `console.info('[ai.audit]', json)` — preserva o comportamento original
 * 2. `aiStatsAuditSink(event)` — agrega métricas in-memory
 *
 * Idempotente: chamar várias vezes não duplica o sink (overrides cada vez).
 * Chamar uma vez na inicialização (ex: rota /api/ai/chat ou /stream).
 */

let installed = false;

export function bootstrapObservability(): void {
  if (installed) return;
  setAuditSink((event: AuditEvent) => {
    // eslint-disable-next-line no-console
    console.info('[ai.audit]', JSON.stringify(event));
    aiStatsAuditSink(event);
  });
  installed = true;
}

/** Para tests: força reinstalar no próximo bootstrap. */
export function _resetObservabilityBootstrap(): void {
  installed = false;
}
