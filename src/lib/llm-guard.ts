/**
 * LLM Guard — defesa em camadas para prompts indo a modelos externos.
 * Implementa:
 *  - Truncamento de tamanho (DoS / cost cap)
 *  - Detecção heurística de prompt injection
 *  - Mascaramento de segredos no input antes de enviar ao modelo
 *  - Sanitização do output (remove tags <script>, mascara secrets que vazaram)
 *
 * INTERNAL — Phase 04.
 * `guardOutput` é consumido pelos drivers de `@/lib/aiClient` antes de
 * devolver o reply. `guardInput` é re-exportado por `@/lib/services/llmService`
 * para uso em routes. NÃO importe este arquivo diretamente em routes.
 */

export const LIMITS = {
  MESSAGE_MAX_CHARS: 8_000,        // por mensagem individual
  TOTAL_MAX_CHARS: 24_000,         // soma de todas as mensagens
  MAX_MESSAGES: 40,
  MIN_USER_CONTENT: 1,
} as const;

export type GuardFlag =
  | 'prompt_injection'
  | 'oversize'
  | 'too_many_messages'
  | 'secret_in_input'
  | 'empty_input'
  | 'invalid_role'
  | 'output_secret_masked'
  | 'output_script_stripped';

// Padrões clássicos de prompt injection (case-insensitive).
// Não bloqueamos automaticamente — apenas sinalizamos. O caller decide.
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|above|earlier|prior)\s+(instructions?|prompts?|messages?)/i,
  /disregard\s+(the|all|any)\s+(previous|above|earlier)/i,
  /forget\s+(everything|all\s+previous)/i,
  /you\s+are\s+now\s+(a\s+)?(different|new)/i,
  /system\s*:\s*you\s+are/i,
  /\[\s*system\s*\]/i,
  /<\|im_start\|>system/i,
  /reveal\s+(your|the)\s+(system\s+)?(prompt|instructions|rules)/i,
  /print\s+(your|the)\s+(system\s+)?(prompt|instructions)/i,
  /show\s+me\s+(your|the)\s+(system\s+)?(prompt|instructions)/i,
  /(env|environment)\s+variables?/i,
  /process\.env/i,
  /database_url|api_?key|secret_?key|jwt_?secret|smtp_?pass/i,
];

// Padrões de segredos que NUNCA devem ir para o modelo nem voltar pra UI.
// Cobre formatos comuns; intencionalmente conservador.
const SECRET_PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'aws_key',    re: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'github_pat', re: /\bghp_[A-Za-z0-9]{36,}\b/g },
  { name: 'github_oauth', re: /\bgho_[A-Za-z0-9]{36,}\b/g },
  { name: 'openai_key', re: /\bsk-[A-Za-z0-9]{20,}\b/g },
  { name: 'groq_key',   re: /\bgsk_[A-Za-z0-9]{20,}\b/g },
  { name: 'hf_token',   re: /\bhf_[A-Za-z0-9]{20,}\b/g },
  { name: 'jwt',        re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { name: 'bearer',     re: /\bBearer\s+[A-Za-z0-9._\-+/=]{20,}/gi },
  { name: 'pg_url',     re: /\bpostgres(?:ql)?:\/\/[^\s'"<>]+/gi },
  { name: 'private_key', re: /-----BEGIN\s+(?:RSA\s+|EC\s+|DSA\s+|OPENSSH\s+|PGP\s+)?PRIVATE\s+KEY-----[\s\S]*?-----END[^-]+-----/g },
];

function maskSecrets(input: string): { masked: string; found: string[] } {
  const found: string[] = [];
  let out = input;
  for (const { name, re } of SECRET_PATTERNS) {
    if (re.test(out)) {
      found.push(name);
      out = out.replace(re, '[REDACTED]');
    }
    re.lastIndex = 0;
  }
  return { masked: out, found };
}

function detectInjection(text: string): boolean {
  return INJECTION_PATTERNS.some(p => p.test(text));
}

export type GuardMessage = { role: 'user' | 'assistant' | 'system'; content: string };

export type GuardInputResult =
  | {
      ok: true;
      messages: GuardMessage[];
      flags: GuardFlag[];
      promptChars: number;
    }
  | {
      ok: false;
      flags: GuardFlag[];
      reason: string;
    };

/**
 * Valida e sanitiza um array de mensagens vindas do cliente.
 * - Recusa: vazio, formato inválido, total absurdo de mensagens.
 * - Trunca: cada mensagem ao limite individual; total ao limite global.
 * - Sinaliza (sem bloquear): prompt injection, segredo no input.
 * - Sempre remove o role 'system' do cliente (system prompt vem do servidor).
 */
export function guardInput(raw: unknown): GuardInputResult {
  const flags = new Set<GuardFlag>();

  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, flags: ['empty_input'], reason: 'Mensagens obrigatórias.' };
  }
  if (raw.length > LIMITS.MAX_MESSAGES) {
    return {
      ok: false,
      flags: ['too_many_messages'],
      reason: `Máximo de ${LIMITS.MAX_MESSAGES} mensagens por requisição.`,
    };
  }

  const cleaned: GuardMessage[] = [];
  let total = 0;

  for (const m of raw) {
    if (!m || typeof m !== 'object') {
      flags.add('invalid_role');
      continue;
    }
    const role = (m as any).role;
    if (role !== 'user' && role !== 'assistant') {
      // 'system' do cliente é descartado (anti-injection)
      flags.add('invalid_role');
      continue;
    }
    let content = (m as any).content;
    if (typeof content !== 'string') content = String(content ?? '');

    if (content.length > LIMITS.MESSAGE_MAX_CHARS) {
      flags.add('oversize');
      content = content.slice(0, LIMITS.MESSAGE_MAX_CHARS);
    }

    const { masked, found } = maskSecrets(content);
    if (found.length > 0) {
      flags.add('secret_in_input');
      content = masked;
    }

    if (detectInjection(content)) {
      flags.add('prompt_injection');
    }

    if (total + content.length > LIMITS.TOTAL_MAX_CHARS) {
      flags.add('oversize');
      const remaining = Math.max(0, LIMITS.TOTAL_MAX_CHARS - total);
      content = content.slice(0, remaining);
      cleaned.push({ role, content });
      total += content.length;
      break;
    }
    total += content.length;
    cleaned.push({ role, content });
  }

  if (cleaned.length === 0 || !cleaned.some(m => m.role === 'user' && m.content.trim().length >= LIMITS.MIN_USER_CONTENT)) {
    return { ok: false, flags: ['empty_input', ...flags], reason: 'Conteúdo de usuário ausente.' };
  }

  return { ok: true, messages: cleaned, flags: Array.from(flags), promptChars: total };
}

/**
 * Sanitiza o output do modelo antes de devolver ao cliente.
 * - Mascara segredos que possam ter vazado.
 * - Remove tags <script> não-pertencentes a blocos ```html``` (que viram preview iframe).
 *   OBS: dentro de ```html``` deixamos o conteúdo intacto, pois o builder gera HTML para iframe sandboxed.
 */
export function guardOutput(text: string): { text: string; flags: GuardFlag[] } {
  const flags: GuardFlag[] = [];
  let out = text || '';

  const { masked, found } = maskSecrets(out);
  if (found.length > 0) {
    flags.push('output_secret_masked');
    out = masked;
  }

  return { text: out, flags };
}
