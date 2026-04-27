import 'server-only';
import { BLOCKS, renderBlocksForPrompt, type BlockId } from './blocks';
import {
  getTemplate,
  renderTemplatePrompt,
  type Template,
  type TemplateId,
} from './templates';
import type { OnboardingAnswers } from './questionnaire';
import { generateSchema, type SchemaPlan } from './schema-generator';
import type { BuildTreeInput, ProjectFile, ProjectTree } from './types';

/**
 * Pipeline de orquestração: respostas do questionário → template + blocos
 * → prompt final consumido pelo modelo (Ollama Cloud / Gemma 4).
 *
 * Política Flow182:
 * - IA NÃO decide stack (lock-in via SYSTEM_PROMPT).
 * - IA NÃO decide arquitetura (template + blocos resolvem isso).
 * - IA SÓ personaliza conteúdo (textos, dados, cores, copy).
 */

export interface ClassifierResult {
  templateId: TemplateId;
  blocks: BlockId[];
  vars: Record<string, string>;
  schema: SchemaPlan;
}

/**
 * Classificador heurístico (sem chamar LLM): respostas → template + blocos.
 * No futuro pode ser substituído por uma chamada curta ao LLM com schema fixo.
 */
export function classify(answers: OnboardingAnswers): ClassifierResult {
  const projectType = answers.project_type ?? 'saas';

  const templateId: TemplateId =
    projectType === 'landing'
      ? 'landing'
      : projectType === 'internal'
      ? 'internal'
      : 'saas'; // 'saas' e 'ai_app' compartilham template SaaS

  const tpl = getTemplate(templateId)!;
  const blocks = new Set<BlockId>(tpl.defaultBlocks);

  // Adiciona blocos opcionais conforme features escolhidas.
  const features = answers.features ?? [];
  if (features.includes('login')) blocks.add('auth');
  if (features.includes('crud')) {
    blocks.add('crud');
    blocks.add('table');
    blocks.add('modal');
    blocks.add('form');
  }
  if (features.includes('dashboard')) {
    blocks.add('sidebar');
    blocks.add('navbar');
  }
  if (features.includes('integrations')) blocks.add('webhook');
  if (features.includes('reports')) blocks.add('logs');

  const vars: Record<string, string> = {
    name: answers.name?.trim() || 'Meu App',
    purpose: answers.data_domain?.trim() || 'gerenciar dados do negócio',
    extra: buildExtraDirectives(answers),
    module3: deriveDomainModule(answers.data_domain),
  };

  const schema = generateSchema(answers.data_domain ?? '');

  return {
    templateId,
    blocks: Array.from(blocks),
    vars,
    schema,
  };
}

function buildExtraDirectives(a: OnboardingAnswers): string {
  const parts: string[] = [];
  if (a.design === 'minimal') {
    parts.push('Estilo minimalista: pouco gradiente, muito espaço em branco, tipografia grande.');
  } else if (a.design === 'corporate') {
    parts.push('Estilo corporativo: paleta sóbria (slate/zinc), sem gradientes vibrantes, foco em legibilidade.');
  }
  if (a.scale === 'large') {
    parts.push('Sinalize visualmente que é multi-tenant (badge de "workspace" no topo da sidebar).');
  }
  if ((a.features ?? []).includes('payment')) {
    parts.push('Inclua um botão "Upgrade" e seção/aba de billing com 3 planos.');
  }
  return parts.join(' ');
}

function deriveDomainModule(dataDomain?: string): string {
  if (!dataDomain) return 'Registros';
  // Heurística simples: usa primeira palavra significativa.
  const cleaned = dataDomain.trim().toLowerCase();
  if (/cliente/.test(cleaned)) return 'Clientes';
  if (/produto/.test(cleaned)) return 'Produtos';
  if (/pedido|venda/.test(cleaned)) return 'Pedidos';
  if (/projeto/.test(cleaned)) return 'Projetos';
  if (/tarefa/.test(cleaned)) return 'Tarefas';
  if (/funcion[áa]rio|colaborador/.test(cleaned)) return 'Colaboradores';
  return 'Registros';
}

/**
 * Compõe o prompt final que será enviado ao modelo, juntando:
 * - identidade do template
 * - basePrompt com placeholders preenchidos
 * - lista de blocos selecionados (instruções estruturadas)
 */
export function buildPromptFromClassifier(c: ClassifierResult): string {
  const tpl = getTemplate(c.templateId)!;
  return composePrompt(tpl, c.vars, c.blocks, c.schema);
}

export function composePrompt(
  template: Template,
  vars: Record<string, string>,
  blocks: BlockId[],
  schema?: SchemaPlan,
): string {
  const rendered = renderTemplatePrompt(template, vars);
  const blocksMd = renderBlocksForPrompt(blocks);

  const schemaSection =
    schema && schema.tables.length
      ? `\nModelo de dados detectado (use estes nomes de tabela/coluna em mocks e tabelas):\n${schema.tables
          .map(
            t =>
              `- **${t.label}** (\`${t.name}\`): ${t.columns
                .filter(c => c.name !== 'created_at' && c.name !== 'updated_at')
                .map(c => c.name)
                .join(', ')}`,
          )
          .join('\n')}\n`
      : '';

  return `Template selecionado: **${template.name}** — ${template.short}

${rendered}

Blocos obrigatórios (use TODOS, sem inventar variantes):
${blocksMd}
${schemaSection}
Lembre-se: gere UM ÚNICO arquivo HTML self-contained conforme as regras do sistema.`;
}

// ============================================================================
// BUILD TREE — saída modular Next.js + TS (sem HTML standalone, sem CDN).
// ============================================================================

function applyVars(content: string, vars: Record<string, string>): string {
  return content.replace(/\{\{(\w+)\}\}/g, (_, k: string) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : ''
  );
}

/**
 * Monta a árvore de arquivos final do projeto a partir de:
 *   1. skeleton do template (Next.js + TS),
 *   2. arquivos dos blocos selecionados (componentes/páginas),
 *   3. schema SQL (de `schemaSql` direto ou derivado de `dataDomain`).
 *
 * Política Flow182: arquivos pré-aprovados, sem invenção. Conflitos de path
 * são resolvidos pelo PRIMEIRO arquivo registrado (template ganha do bloco).
 * Placeholders {{var}} no `content` são expandidos com `input.vars`.
 */
export function buildProjectTree(input: BuildTreeInput): ProjectTree {
  const tpl = getTemplate(input.templateId);
  if (!tpl) throw new Error(`unknown template: ${input.templateId}`);

  const vars = input.vars ?? {};
  const files: ProjectFile[] = [];
  const seen = new Set<string>();
  const push = (f: ProjectFile) => {
    if (seen.has(f.path)) return;
    seen.add(f.path);
    files.push({ ...f, content: applyVars(f.content, vars) });
  };

  for (const f of tpl.files ?? []) push(f);

  for (const id of input.blockIds) {
    const b = BLOCKS[id as BlockId];
    if (!b?.files) continue;
    for (const f of b.files) push(f);
  }

  let sql: string | null = input.schemaSql ?? null;
  if (!sql && input.dataDomain) {
    sql = generateSchema(input.dataDomain).sql || null;
  }
  if (sql && sql.trim()) {
    push({ path: 'db/schema.sql', content: sql, language: 'sql' });
  }

  return { files };
}

/**
 * Atalho: roda o classificador heurístico e devolve a ProjectTree pronta.
 * Útil quando o caller só tem `OnboardingAnswers` em mãos.
 */
export function buildProjectTreeFromAnswers(answers: OnboardingAnswers): ProjectTree {
  const c = classify(answers);
  return buildProjectTree({
    templateId: c.templateId,
    blockIds: c.blocks,
    vars: c.vars,
    schemaSql: c.schema.sql || null,
  });
}

/** Mesma ideia, partindo de um ClassifierResult já pronto. */
export function buildProjectTreeFromClassifier(c: ClassifierResult): ProjectTree {
  return buildProjectTree({
    templateId: c.templateId,
    blockIds: c.blocks,
    vars: c.vars,
    schemaSql: c.schema.sql || null,
  });
}

export type { ProjectFile, ProjectTree, BuildTreeInput } from './types';
