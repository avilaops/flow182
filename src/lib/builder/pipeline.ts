import 'server-only';
import { renderBlocksForPrompt, type BlockId } from './blocks';
import {
  getTemplate,
  renderTemplatePrompt,
  type Template,
  type TemplateId,
} from './templates';
import type { OnboardingAnswers } from './questionnaire';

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

  return {
    templateId,
    blocks: Array.from(blocks),
    vars,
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
  return composePrompt(tpl, c.vars, c.blocks);
}

export function composePrompt(
  template: Template,
  vars: Record<string, string>,
  blocks: BlockId[],
): string {
  const rendered = renderTemplatePrompt(template, vars);
  const blocksMd = renderBlocksForPrompt(blocks);
  return `Template selecionado: **${template.name}** — ${template.short}

${rendered}

Blocos obrigatórios (use TODOS, sem inventar variantes):
${blocksMd}

Lembre-se: gere UM ÚNICO arquivo HTML self-contained conforme as regras do sistema.`;
}
