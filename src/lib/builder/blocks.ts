import 'server-only';

/**
 * Biblioteca de blocos reutilizáveis (Component Library).
 *
 * Política da arquitetura Flow182: a IA NÃO inventa blocos. Ela seleciona
 * dessa biblioteca e personaliza apenas conteúdo (textos, dados, cores).
 *
 * Cada bloco é um snippet de instrução curta + descrição estrutural que o
 * orquestrador injeta no prompt do modelo (ver `pipeline.ts`).
 *
 * Para adicionar novo bloco: crie aqui, dê um id estável, e referencie nos
 * templates (`templates.ts`).
 */

export type BlockCategory = 'ui' | 'backend' | 'infra';

export interface Block {
  id: string;
  name: string;
  category: BlockCategory;
  /** Descrição em português usada no prompt da IA. */
  spec: string;
}

export const BLOCKS: Record<string, Block> = {
  // ---------------------- UI ----------------------
  navbar: {
    id: 'navbar',
    name: 'Navbar',
    category: 'ui',
    spec: 'Barra superior fixa com logo à esquerda, links centrais e botão CTA à direita. Glassmorphism, backdrop-blur, sticky top-0.',
  },
  sidebar: {
    id: 'sidebar',
    name: 'Sidebar',
    category: 'ui',
    spec: 'Menu lateral fixo (240px) com logo no topo, ícones lucide + labels, item ativo destacado com gradiente, perfil do usuário no rodapé.',
  },
  table: {
    id: 'table',
    name: 'Table',
    category: 'ui',
    spec: 'Tabela responsiva com header sticky, zebra rows, ordenação por coluna (useState), paginação client-side e busca por texto.',
  },
  modal: {
    id: 'modal',
    name: 'Modal',
    category: 'ui',
    spec: 'Modal centralizado com overlay escuro, AnimatePresence (Framer Motion), botão close no canto, foco automático no primeiro input.',
  },
  form: {
    id: 'form',
    name: 'Form',
    category: 'ui',
    spec: 'Formulário com labels, validação client-side, mensagens de erro inline em vermelho, botão primário com loading state.',
  },

  // ---------------------- BACKEND ----------------------
  crud: {
    id: 'crud',
    name: 'CRUD generator',
    category: 'backend',
    spec: 'Operações Create / Read / Update / Delete com array em useState (mock). Cada item tem id, createdAt. Render reativo após cada ação.',
  },
  upload: {
    id: 'upload',
    name: 'Upload handler',
    category: 'backend',
    spec: 'Input file com drag-and-drop, preview do arquivo (FileReader para imagens), barra de progresso e validação de tamanho (max 5MB).',
  },
  webhook: {
    id: 'webhook',
    name: 'Webhook handler',
    category: 'backend',
    spec: 'Card explicando endpoint POST /webhook, exemplo de payload JSON, log dos últimos 5 eventos recebidos (mock) com timestamp.',
  },
  logs: {
    id: 'logs',
    name: 'Logs viewer',
    category: 'infra',
    spec: 'Console-like view com log entries (timestamp, level: info/warn/error, message), filtro por level, autoscroll opcional.',
  },

  // ---------------------- INFRA ----------------------
  auth: {
    id: 'auth',
    name: 'Auth (login/signup)',
    category: 'infra',
    spec: 'Tela centralizada com card glass, tabs Login/Cadastro, campos email + senha, social buttons (Google/GitHub mock), link "esqueci senha".',
  },
};

export type BlockId = keyof typeof BLOCKS;

export function getBlock(id: string): Block | null {
  return BLOCKS[id] ?? null;
}

export function listBlocks(category?: BlockCategory): Block[] {
  const all = Object.values(BLOCKS);
  return category ? all.filter(b => b.category === category) : all;
}

/** Renderiza blocos como instruções markdown para injetar no prompt. */
export function renderBlocksForPrompt(ids: string[]): string {
  const items = ids
    .map(id => BLOCKS[id])
    .filter((b): b is Block => Boolean(b));
  if (!items.length) return '';
  return items
    .map(b => `- **${b.name}** (${b.id}): ${b.spec}`)
    .join('\n');
}
