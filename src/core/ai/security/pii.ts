/**
 * PII redaction — sanitiza dados sensíveis antes de logar / auditar.
 *
 * Conforme `docs/AI/REGRAS.md §7`: audit log é OBRIGATÓRIO e deve ser
 * sem PII bruto. Este módulo é a única porta de redaction do sistema.
 *
 * Cobertura: email, CPF, CNPJ, telefone BR, cartão de crédito (16 dígitos),
 * Bearer/sk_/api keys.
 *
 * Strategy: regex-based, fail-safe — se algo é dúvida, redacta.
 */

const RE_EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const RE_CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;
const RE_CNPJ = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g;
const RE_PHONE_BR = /(?:\+?55\s?)?\(?\b\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g;
const RE_CARD = /\b(?:\d[ -]?){13,19}\b/g;
const RE_BEARER = /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi;
const RE_SK_TOKEN = /\bsk-[A-Za-z0-9_-]{16,}\b/g;
const RE_API_KEY = /\b(?:api[_-]?key|x-api-key|secret)[=:]\s*[A-Za-z0-9._-]{16,}/gi;

const REPLACEMENTS: Array<[RegExp, string]> = [
  [RE_BEARER, '[REDACTED:bearer]'],
  [RE_SK_TOKEN, '[REDACTED:token]'],
  [RE_API_KEY, '[REDACTED:apikey]'],
  [RE_EMAIL, '[REDACTED:email]'],
  [RE_CNPJ, '[REDACTED:cnpj]'],
  [RE_CPF, '[REDACTED:cpf]'],
  [RE_CARD, '[REDACTED:card]'],
  [RE_PHONE_BR, '[REDACTED:phone]'],
];

/** Redacta PII de uma string. Idempotente: redactPII(redactPII(x)) === redactPII(x). */
export function redactPII(input: string): string {
  if (!input) return input;
  let out = input;
  for (const [re, repl] of REPLACEMENTS) {
    out = out.replace(re, repl);
  }
  return out;
}

/** Redacta PII de um objeto raso (apenas valores string). Não recursivo profundo. */
export function redactObject<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = typeof v === 'string' ? redactPII(v) : v;
  }
  return out as T;
}
