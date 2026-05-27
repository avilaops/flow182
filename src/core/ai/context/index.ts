/**
 * Public entry do Context Builder.
 *
 * Apps NÃO importam módulos internos. Sempre via:
 *   `import { buildContext, sendWithContext } from '@/core/ai/context'`
 */

export { buildContext } from './builder';
export {
  resolveSecurity,
  setSecurityResolver,
  _resetSecurityResolver,
  type SecurityResolver,
  DefaultSecurityResolver,
} from './security';
export {
  ragSearch,
  setRagSearcher,
  _resetRagSearcher,
  type RagSearcher,
  NoopRagSearcher,
  InMemoryRagSearcher,
} from './rag';
export {
  registerTool,
  unregisterTool,
  listAllTools,
  listAllowedTools,
  _resetToolRegistry,
} from './mcp';
export {
  memoryRecent,
  setMemoryStore,
  _resetMemoryStore,
  type MemoryStore,
  NoopMemoryStore,
  InMemoryMemoryStore,
} from './memory';
export {
  compileSystemPrompt,
  compileFullSystemMessage,
  renderRagChunks,
  renderToolList,
  renderMemory,
} from './prompt-compiler';
export { sendWithContext } from './send-with-context';
export { streamWithContext, type StreamWithContextOptions } from './stream-with-context';
export type {
  BuiltContext,
  BuildContextOptions,
  RagChunk,
  ToolSpec,
  MemoryEntry,
  SecurityResolution,
  Scope,
} from './types';
