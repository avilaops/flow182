/**
 * Parsers seguros para output do LLM.
 *
 * Centralizado aqui porque o builder antigo extraía HTML em 4 lugares
 * separados (cliente + onboarding + rebuild + adapter) com regexes
 * divergentes. Versão única + robusta evita drift.
 *
 * Ver docs/qa/AUDITORIA.md §Fase 02 (lógica duplicada) e §Fase 04 (débito).
 */

/**
 * Extrai um bloco HTML do texto produzido pelo LLM.
 *
 * Estratégias (na ordem):
 *  1. ` ```html ... ``` ` (com qualquer whitespace após "html").
 *  2. Bloco ``` ... ``` genérico que contenha `<!DOCTYPE`.
 *  3. HTML cru sem cercas de código (`<!DOCTYPE html>` … `</html>`).
 *
 * Retorna `''` se nenhuma das estratégias casar (LLM truncou ou produziu
 * formato inesperado). O caller deve interpretar `''` como falha de
 * geração e **não** debitar crédito.
 */
export function extractHtml(text: string): string {
  if (!text) return '';
  // 1) Bloco ```html ... ```
  const fenced = text.match(/```html\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  // 2) Bloco ``` ... ``` genérico que contenha <!DOCTYPE
  const generic = text.match(/```\s*(<!DOCTYPE[\s\S]*?)```/i);
  if (generic?.[1]) return generic[1].trim();
  // 3) HTML cru
  const raw = text.match(/<!DOCTYPE\s+html[\s\S]*<\/html>/i);
  if (raw?.[0]) return raw[0].trim();
  return '';
}
