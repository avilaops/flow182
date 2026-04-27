/**
 * MCP (Model Context Protocol / Multi-Capability Plane) — execution layer.
 *
 * Onde o LLM **age** sobre o mundo: criar arquivo, rodar build, abrir issue
 * no GitHub, deployar, etc. O orchestrator decide *que* ação chamar; o
 * executor registra, executa e persiste o resultado em `actions`.
 *
 * Princípios:
 *   - toda ação é tipada (ActionType) e idempotente quando possível;
 *   - toda execução é logada na tabela `actions` (ver migration 004);
 *   - falhas são erros estruturados (não throw silencioso).
 */

export {
  ACTION_TYPES,
  type ActionType,
  type ActionInput,
  type ActionResult,
  type ActionRecord,
} from './actions';

export { executeAction, listActions } from './executor';
