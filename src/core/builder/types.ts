/**
 * Tipos canônicos da camada `/core/builder` quando ela emite uma
 * **árvore de projeto** (arquivos prontos para gravar em disco/DB).
 *
 * Política Flow182:
 *   - SEM HTML standalone, SEM CDN.
 *   - Saída sempre modular (componentes Next.js + TypeScript).
 *   - O builder NUNCA inventa libs: só compõe arquivos pré-aprovados
 *     vindos de templates e blocos.
 */

export interface ProjectFile {
  /** Caminho relativo à raiz do projeto (POSIX). Ex: `src/app/page.tsx`. */
  path: string;
  /** Conteúdo bruto do arquivo. */
  content: string;
  /** Linguagem para o editor / persistência (`tsx`, `ts`, `sql`, `json`, …). */
  language?: string;
}

export interface ProjectTree {
  files: ProjectFile[];
}

/**
 * Entrada estruturada para `buildProjectTree`. Pode vir do questionário
 * (via `classify`) ou direto da API quando o caller já sabe o template.
 */
export interface BuildTreeInput {
  templateId: string;
  blockIds: string[];
  /** Variáveis para placeholders {{name}}, {{purpose}}, … nos arquivos. */
  vars?: Record<string, string>;
  /** Domínio em NL ("clientes e pedidos") — se passado, gera schema. */
  dataDomain?: string | null;
  /** Schema pronto (substitui dataDomain se ambos forem passados). */
  schemaSql?: string | null;
}
