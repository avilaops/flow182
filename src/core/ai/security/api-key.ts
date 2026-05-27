import 'server-only';

/**
 * API key opcional — modo dev libera tudo, modo prod exige header `x-ai-key`.
 *
 * Ativação: setar env `AI_API_KEYS=key1,key2,key3` (separadas por vírgula).
 * Sem env: tudo passa (modo dev).
 *
 * Não há banco — chaves estáticas via env. Para algo mais robusto (rotacionável,
 * por usuário) usar a tabela `api_keys` que já existe no setor Engines.
 */

export type ApiKeyCheck =
  | { ok: true; key?: string }
  | { ok: false; status: number; error: string };

function getKeys(): Set<string> {
  const raw = process.env.AI_API_KEYS;
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

/**
 * Valida o header `x-ai-key` SE `AI_API_KEYS` estiver setado.
 *
 * - Sem env → `{ok: true}` (modo dev).
 * - Com env e header bate → `{ok: true, key}`.
 * - Com env e header missing/inválido → `{ok: false, status: 401, error}`.
 */
export function checkApiKeyOptional(req: Request): ApiKeyCheck {
  const keys = getKeys();
  if (keys.size === 0) return { ok: true };
  const provided = req.headers.get('x-ai-key') ?? '';
  if (!provided) {
    return { ok: false, status: 401, error: 'missing_api_key' };
  }
  if (!keys.has(provided)) {
    return { ok: false, status: 401, error: 'invalid_api_key' };
  }
  return { ok: true, key: provided };
}

/** Para tests: força reload das keys (útil quando muda env). */
export function _testReadKeys(): string[] {
  return [...getKeys()];
}
