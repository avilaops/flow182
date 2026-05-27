import 'server-only';
import type { BlockId } from './blocks';
import type { ProjectFile } from './types';
import { SAAS_SKELETON, LANDING_SKELETON, INTERNAL_SKELETON } from './skeletons';

/**
 * Registry de templates (blueprints prontos).
 *
 * Política Flow182: a IA SEMPRE começa de um template. Nunca do zero.
 * Cada template define:
 * - identidade (nome, descrição, ícone)
 * - blocos default que devem aparecer
 * - prompt-base que o orquestrador usa para gerar o app
 *
 * Para adicionar template: crie um id estável, declare blocos default
 * e escreva o prompt-base com placeholders {{name}}, {{purpose}}, etc.
 */

export type TemplateId = 'saas' | 'landing' | 'internal';

export interface Template {
  id: TemplateId;
  name: string;
  short: string;
  longDescription: string;
  /** Blocos default que serão injetados no prompt-base. */
  defaultBlocks: BlockId[];
  /**
   * Prompt-base em pt-BR. Use placeholders entre chaves duplas para
   * substituição via `renderTemplatePrompt`.
   */
  basePrompt: string;
  /**
   * Skeleton de arquivos (Next.js + TS). Quando presente, alimenta
   * `buildProjectTree` em pipeline.ts. Placeholders {{var}} dentro de
   * `content` são substituídos com `vars` no momento do build.
   */
  files?: ProjectFile[];
}

export const TEMPLATES: Record<TemplateId, Template> = {
  saas: {
    id: 'saas',
    name: 'SaaS padrão',
    short: 'Auth + Dashboard + Billing + CRUD multi-tenant',
    longDescription:
      'Aplicação SaaS completa com tela de login, dashboard com KPIs, tabela de dados ' +
      'editável, modal de criação, página de billing (3 planos) e perfil do usuário. ' +
      'Layout dark moderno, sidebar fixa, navbar superior.',
    defaultBlocks: ['auth', 'sidebar', 'navbar', 'table', 'modal', 'form', 'crud'],
    basePrompt: `Construa um SaaS chamado "{{name}}" cuja proposta é: {{purpose}}.
Estrutura obrigatória:
1. Tela de login (entrada do app, com transição para dashboard ao clicar entrar).
2. Dashboard pós-login com sidebar fixa, navbar superior e área principal contendo:
   - 4 cards de KPI no topo (números coerentes com o domínio do app).
   - 1 gráfico Recharts (line ou area) com dados dos últimos 12 meses.
   - 1 tabela CRUD com 8 linhas mockadas, busca, ordenação e botão "Novo".
   - Modal de criação/edição com formulário validado.
3. Página de billing acessível via sidebar com 3 planos (Free, Pro, Business).
4. Tema dark, gradientes pink→purple→orange, glassmorphism em cards.
{{extra}}`,
    files: SAAS_SKELETON,
  },

  landing: {
    id: 'landing',
    name: 'Landing Page',
    short: 'Hero + Features + Pricing + CTA + SEO',
    longDescription:
      'Página de marketing focada em conversão: hero com gradiente, grade de 6 features, ' +
      'depoimentos, 3 planos de pricing, FAQ e CTA final. Sem login, sem dashboard.',
    defaultBlocks: ['navbar', 'form'],
    basePrompt: `Construa uma landing page de marketing para "{{name}}". Proposta de valor: {{purpose}}.
Estrutura obrigatória (uma única página, scroll vertical):
1. Navbar fixa transparente com blur ao scroll.
2. Hero gigante com headline impactante, subheadline, 2 CTAs (primário + secundário) e mockup ilustrativo (use SVG ou divs estilizadas, não imagens externas).
3. Seção "Como funciona" com 3 passos numerados.
4. Grid de 6 features (ícone lucide + título + descrição curta).
5. Seção de depoimentos com 3 cards (avatar via i.pravatar.cc, nome, cargo, frase).
6. 3 planos de pricing (Free, Pro destacado, Enterprise).
7. FAQ com 5 perguntas em accordion.
8. Footer com links.
{{extra}}`,
    files: LANDING_SKELETON,
  },

  internal: {
    id: 'internal',
    name: 'Sistema Interno (ERP)',
    short: 'Usuários + Permissões + Logs + Módulos',
    longDescription:
      'Backoffice / ERP básico para uso interno. Sidebar com módulos, gerenciamento de ' +
      'usuários e permissões (roles), tela de logs de auditoria e dashboard executivo.',
    defaultBlocks: ['auth', 'sidebar', 'navbar', 'table', 'modal', 'form', 'crud', 'logs'],
    basePrompt: `Construa um sistema interno (backoffice/ERP) chamado "{{name}}". Domínio: {{purpose}}.
Estrutura obrigatória:
1. Login simples no boot.
2. Sidebar com 4 módulos: Dashboard, Usuários, {{module3}}, Logs.
3. Dashboard: 6 cards de KPI + tabela "Últimas atividades" (10 linhas).
4. Módulo Usuários: tabela CRUD com colunas (nome, email, role, status), modal de criação/edição com select de role (admin, manager, viewer).
5. Módulo {{module3}}: tabela CRUD coerente com o domínio.
6. Módulo Logs: lista cronológica com filtro por level (info, warn, error) e timestamp formatado.
7. Tema dark corporativo (slate/zinc), menos gradientes, mais funcional.
{{extra}}`,
    files: INTERNAL_SKELETON,
  },
};

export function getTemplate(id: string): Template | null {
  return (TEMPLATES as Record<string, Template>)[id] ?? null;
}

export function listTemplates(): Template[] {
  return Object.values(TEMPLATES);
}

/** Substitui placeholders {{key}} no basePrompt do template. */
export function renderTemplatePrompt(
  template: Template,
  vars: Record<string, string>,
): string {
  return template.basePrompt.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
}
