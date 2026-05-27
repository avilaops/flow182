/**
 * @flow182/platform — fronteira entre Flow 182 (produto) e Platform (infra de IA).
 *
 * Flow 182 importa daqui. Não deve importar de `@/core/ai/*` diretamente.
 *
 * @example
 * import { getPlatform } from '@/platform';
 *
 * const platform = getPlatform();
 * const r = await platform.complete({
 *   messages: [{ role: 'user', content: 'olá' }],
 *   capability: 'fast',
 *   task: 'builder.iterate',
 * });
 */
export * from './types';
export { getPlatform } from './client';
