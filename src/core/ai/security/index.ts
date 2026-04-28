/**
 * Public entry da Security Layer.
 *
 * Apps NUNCA importam módulos internos. Sempre via:
 *   `import { redactPII, emitAuditEvent, executeTool } from '@/core/ai/security'`
 */

export { redactPII, redactObject } from './pii';
export {
  emitAuditEvent,
  setAuditSink,
  _resetAuditSink,
  type AuditEvent,
  type AuditSink,
} from './audit';
export {
  registerToolHandler,
  unregisterToolHandler,
  getToolHandler,
  _resetToolHandlers,
  type ToolHandler,
} from './tool-handler';
export {
  executeTool,
  ToolNotAllowedError,
  ToolHandlerNotFoundError,
} from './execute-tool';
