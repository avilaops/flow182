/**
 * Tool handlers — registra função executável por tool.
 *
 * Spec da tool fica em `context/mcp.ts`. O HANDLER (código que roda)
 * fica aqui. Separação de spec/handler permite registry distribuído
 * e testes onde só a spec é necessária.
 */

export type ToolHandler<I = unknown, O = unknown> = (input: I) => Promise<O>;

const handlers = new Map<string, ToolHandler>();

export function registerToolHandler(name: string, handler: ToolHandler): void {
  if (handlers.has(name)) {
    throw new Error(`[ai/tool-handler] handler already registered: ${name}`);
  }
  handlers.set(name, handler);
}

export function unregisterToolHandler(name: string): void {
  handlers.delete(name);
}

export function getToolHandler(name: string): ToolHandler | undefined {
  return handlers.get(name);
}

export function _resetToolHandlers(): void {
  handlers.clear();
}
