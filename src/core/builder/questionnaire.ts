/**
 * Questionário de onboarding (6 níveis).
 *
 * Sem dependências server-only — pode ser importado tanto pelo cliente
 * (UI do questionário) quanto pelo servidor (classificador + pipeline).
 */

export type QuestionType = 'single' | 'multi' | 'text';

export interface QuestionOption {
  id: string;
  label: string;
}

export interface Question {
  id: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  type: QuestionType;
  /** Opcional para `text`. */
  options?: QuestionOption[];
  /** Placeholder para inputs `text`. */
  placeholder?: string;
  required?: boolean;
}

export const QUESTIONS: Question[] = [
  // Nível 1 — Tipo
  {
    id: 'project_type',
    level: 1,
    title: 'O que você quer construir?',
    type: 'single',
    required: true,
    options: [
      { id: 'landing', label: 'Landing page' },
      { id: 'saas', label: 'SaaS' },
      { id: 'internal', label: 'Sistema interno (ERP/backoffice)' },
      { id: 'ai_app', label: 'App com IA' },
    ],
  },
  // Nível 2 — Objetivo
  {
    id: 'goal',
    level: 2,
    title: 'Qual é o objetivo principal?',
    type: 'single',
    required: true,
    options: [
      { id: 'sell', label: 'Vender' },
      { id: 'manage', label: 'Gerenciar dados' },
      { id: 'automate', label: 'Automatizar processos' },
      { id: 'build_saas', label: 'Criar produto SaaS' },
    ],
  },
  // Nível 3 — Funcionalidades
  {
    id: 'features',
    level: 3,
    title: 'De quais funcionalidades você precisa?',
    type: 'multi',
    options: [
      { id: 'login', label: 'Login / autenticação' },
      { id: 'payment', label: 'Pagamento (Stripe)' },
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'integrations', label: 'Integrações externas' },
      { id: 'crud', label: 'CRUD de dados' },
      { id: 'reports', label: 'Relatórios' },
    ],
  },
  // Nível 4 — Complexidade
  {
    id: 'scale',
    level: 4,
    title: 'Qual a escala esperada?',
    type: 'single',
    options: [
      { id: 'small', label: 'Até 100 usuários' },
      { id: 'medium', label: '100 a 10k usuários' },
      { id: 'large', label: '10k+ usuários (multi-tenant)' },
    ],
  },
  // Nível 5 — Design
  {
    id: 'design',
    level: 5,
    title: 'Estilo visual?',
    type: 'single',
    options: [
      { id: 'minimal', label: 'Minimalista' },
      { id: 'modern', label: 'Moderno (gradientes, glass)' },
      { id: 'corporate', label: 'Corporativo (sóbrio, sério)' },
    ],
  },
  // Nível 6 — Dados
  {
    id: 'data_domain',
    level: 6,
    title: 'Que dados/domínio o app vai gerenciar?',
    type: 'text',
    required: true,
    placeholder: 'Ex.: clientes e pedidos de uma loja de roupas',
  },
];

export interface OnboardingAnswers {
  project_type?: string;
  goal?: string;
  features?: string[];
  scale?: string;
  design?: string;
  data_domain?: string;
  /** Nome do app (extra, opcional, perguntado fora do questionário). */
  name?: string;
}
