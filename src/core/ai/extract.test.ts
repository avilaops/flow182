import { describe, it, expect } from 'vitest';
import { extractHtml } from './extract';

describe('extractHtml', () => {
  it('extrai bloco ```html cercado', () => {
    const out = extractHtml('Aqui está:\n```html\n<!DOCTYPE html><html></html>\n```\nfim');
    expect(out).toBe('<!DOCTYPE html><html></html>');
  });

  it('aceita whitespace variado após "html"', () => {
    expect(extractHtml('```html  \n<!DOCTYPE html><html></html>```')).toContain('<html>');
    expect(extractHtml('```html<!DOCTYPE html><html></html>```')).toContain('<html>');
  });

  it('cai no fallback de bloco genérico com DOCTYPE', () => {
    const out = extractHtml('```\n<!DOCTYPE html>\n<html><body>x</body></html>\n```');
    expect(out).toContain('<body>x</body>');
  });

  it('cai no fallback de HTML cru sem cercas', () => {
    const out = extractHtml('texto antes <!DOCTYPE html><html><body>cru</body></html> texto depois');
    expect(out).toContain('<body>cru</body>');
  });

  it('retorna string vazia em truncamento (sem ``` final)', () => {
    expect(extractHtml('```html\n<!DOCTYPE html><html><body>...sem fim')).toBe('');
  });

  it('retorna string vazia para entrada vazia ou não-HTML', () => {
    expect(extractHtml('')).toBe('');
    expect(extractHtml('só texto, sem html')).toBe('');
  });

  it('é case-insensitive no fence "html"', () => {
    expect(extractHtml('```HTML\n<!DOCTYPE html><html></html>\n```')).toContain('<html>');
  });
});
