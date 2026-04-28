import { describe, it, expect } from 'vitest';

import { redactPII, redactObject } from './pii';

describe('security/pii', () => {
  it('redacta email', () => {
    expect(redactPII('contato: foo.bar@example.com aqui')).toBe(
      'contato: [REDACTED:email] aqui',
    );
  });

  it('redacta CPF formatado e cru', () => {
    expect(redactPII('cpf 123.456.789-00')).toMatch(/REDACTED:cpf/);
    expect(redactPII('cpf 12345678900')).toMatch(/REDACTED:cpf/);
  });

  it('redacta CNPJ formatado e cru', () => {
    expect(redactPII('cnpj 12.345.678/0001-99')).toMatch(/REDACTED:cnpj/);
    expect(redactPII('cnpj 12345678000199')).toMatch(/REDACTED:cnpj/);
  });

  it('redacta telefone BR (com e sem DDI)', () => {
    expect(redactPII('liga 11 91234-5678')).toMatch(/REDACTED:phone/);
    expect(redactPII('+55 (11) 91234-5678')).toMatch(/REDACTED:phone/);
  });

  it('redacta cartão de crédito (16 dígitos)', () => {
    expect(redactPII('card 4111 1111 1111 1111 expirado')).toMatch(/REDACTED:card/);
    expect(redactPII('4111111111111111')).toMatch(/REDACTED:card/);
  });

  it('redacta Bearer token', () => {
    expect(redactPII('Authorization: Bearer abcdef123456ghijklmnop')).toMatch(
      /REDACTED:bearer/,
    );
  });

  it('redacta sk-* tokens', () => {
    expect(redactPII('key=sk-proj-abc123def456ghi789jkl0')).toMatch(/REDACTED:token/);
  });

  it('redacta api_key=...', () => {
    expect(redactPII('api_key=abcdef1234567890ABCDEF')).toMatch(/REDACTED:apikey/);
  });

  it('preserva texto sem PII', () => {
    expect(redactPII('mensagem comum sem dados sensíveis')).toBe(
      'mensagem comum sem dados sensíveis',
    );
  });

  it('é idempotente', () => {
    const once = redactPII('email foo@bar.com e cpf 123.456.789-00');
    const twice = redactPII(once);
    expect(twice).toBe(once);
  });

  it('redactObject só toca strings', () => {
    const out = redactObject({ name: 'foo@bar.com', age: 30, ok: true });
    expect(out.name).toBe('[REDACTED:email]');
    expect(out.age).toBe(30);
    expect(out.ok).toBe(true);
  });

  it('redactPII em string vazia retorna string vazia', () => {
    expect(redactPII('')).toBe('');
  });
});
