import 'server-only';
import {
  ollamaChatCompletion,
  OLLAMA_MODEL,
  OLLAMA_API_KEY,
  OLLAMA_BASE_URL,
  DEFAULT_MODEL_ID,
} from '@/lib/ollama';
import { guardOutput } from '@/lib/llm-guard';
import { TEMPLATES } from '@/lib/builder/templates';
import { withCache } from '@/lib/cache';

/**
 * aiClient.ts — Phase 04 (AI Client Abstraction)
 *
 * Esta é a ÚNICA superfície de IA exposta ao resto do app. Routes e
 * services NÃO devem importar `@/lib/ollama`, `@/lib/groq` ou
 * `@/lib/llm-guard` diretamente — todas as chamadas passam por aqui.
 *
 * Drivers disponíveis (selecionáveis via env `AI_CLIENT_DRIVER`):
 *  - `ollama`   : provider real atual (Gemma via Ollama Cloud/local).
 *  - `mock`     : determinístico, usado em testes/dev sem rede.
 *  - `platform` : stub do futuro orquestrador externo (Platform). Throws.
 *
 * Hoje só `runLLM` tem implementação real (via OllamaDriver). Os outros
 * métodos (`queryRAG`, `runMCP`, `getTemplates`, `getTechnologies`)
 * delegam para o MockDriver até que a Platform externa seja plugada.
 */

// --------------------------------------------------------------------------
// Types
// --------------------------------------------------------------------------

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type RunLLMInput = {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
};

export type RunLLMOutput = {
  content: string;
  tokens?: number;
  model: string;
  latencyMs: number;
};

export type RagMatch = {
  id: string;
  text: string;
  score: number;
  metadata?: Record<string, unknown>;
};

export type RagResult = { matches: RagMatch[] };

export type McpResult = { ok: boolean; result?: unknown; error?: string };

export type TemplateInfo = {
  id: string;
  name: string;
  description?: string;
  tags?: string[];
};

export type TechnologyInfo = {
  id: string;
  name: string;
  category: string;
  metadata?: Record<string, unknown>;
};

/**
 * Phase 05: per-driver rate quota snapshot. Drivers that talk to a
 * metered upstream (e.g. PlatformDriver hitting an external API with
 * `X-RateLimit-*` headers) can update this on every response. Drivers
 * with no notion of quota (Ollama local/cloud) leave it `null`.
 */
export type QuotaStatus = {
  driver: AIDriver;
  remaining: number | null;
  limit: number | null;
  /** Unix ms when the quota resets, or null if unknown. */
  resetAt: number | null;
  updatedAt: number;
};

export interface AIClient {
  runLLM(input: RunLLMInput): Promise<RunLLMOutput>;
  queryRAG(
    query: string,
    opts?: { k?: number; collection?: string },
  ): Promise<RagResult>;
  runMCP(tool: string, input: unknown): Promise<McpResult>;
  getTemplates(): Promise<TemplateInfo[]>;
  getTechnologies(): Promise<TechnologyInfo[]>;
  getQuotaStatus(): QuotaStatus;
}

export type AIDriver = 'ollama' | 'mock' | 'platform';

// --------------------------------------------------------------------------
// MockDriver
// --------------------------------------------------------------------------

const MOCK_TECHNOLOGIES: TechnologyInfo[] = [
  { id: 'nextjs',       name: 'Next.js',         category: 'frontend' },
  { id: 'react',        name: 'React',           category: 'frontend' },
  { id: 'tailwind',     name: 'Tailwind CSS',    category: 'frontend' },
  { id: 'framer-motion', name: 'Framer Motion',  category: 'frontend' },
  { id: 'recharts',     name: 'Recharts',        category: 'frontend' },
  { id: 'nodejs',       name: 'Node.js',         category: 'backend' },
  { id: 'express',      name: 'Express',         category: 'backend' },
  { id: 'postgres',     name: 'PostgreSQL',      category: 'database' },
  { id: 'redis',        name: 'Redis',           category: 'database' },
  { id: 'sqlite',       name: 'SQLite',          category: 'database' },
  { id: 'ollama',       name: 'Ollama',          category: 'llm' },
  { id: 'openai',       name: 'OpenAI',          category: 'llm' },
  { id: 'groq',         name: 'Groq',            category: 'llm' },
  { id: 'hugging-face', name: 'Hugging Face',    category: 'llm' },
  { id: 'langchain',    name: 'LangChain',       category: 'llm' },
  { id: 'stripe',       name: 'Stripe',          category: 'payments' },
  { id: 'resend',       name: 'Resend',          category: 'email' },
  { id: 'github',       name: 'GitHub',          category: 'devops' },
  { id: 'docker',       name: 'Docker',          category: 'devops' },
  { id: 'caddy',        name: 'Caddy',           category: 'devops' },
  { id: 'sentry',       name: 'Sentry',          category: 'observability' },
];

export class MockDriver implements AIClient {
  protected quota: QuotaStatus = {
    driver: 'mock',
    remaining: null,
    limit: null,
    resetAt: null,
    updatedAt: Date.now(),
  };

  async runLLM(input: RunLLMInput): Promise<RunLLMOutput> {
    const startedAt = Date.now();
    const lastUser = [...input.messages].reverse().find(m => m.role === 'user');
    const echo = lastUser?.content?.slice(0, 200) ?? '';
    const content = `[mock_driver] echo: ${echo}`;
    return {
      content,
      tokens: undefined,
      model: 'mock:echo-1',
      latencyMs: Date.now() - startedAt,
    };
  }

  async queryRAG(
    query: string,
    opts?: { k?: number; collection?: string },
  ): Promise<RagResult> {
    const k = Math.max(1, Math.min(10, opts?.k ?? 3));
    const collection = opts?.collection ?? 'default';
    const matches: RagMatch[] = Array.from({ length: k }, (_, i) => ({
      id: `mock-${collection}-${i + 1}`,
      text: `Mock RAG match #${i + 1} for query: ${query.slice(0, 80)}`,
      score: Number((1 - i * 0.1).toFixed(3)),
      metadata: { collection, mock: true },
    }));
    return { matches };
  }

  async runMCP(tool: string, _input: unknown): Promise<McpResult> {
    return {
      ok: false,
      error: `mock_driver: tool ${tool} not implemented`,
    };
  }

  async getTemplates(): Promise<TemplateInfo[]> {
    // Phase 05: 5min cache. Templates are static at runtime.
    return withCache('ai:templates:mock', 300, async () =>
      Object.values(TEMPLATES).map(t => ({
        id: t.id,
        name: t.name,
        description: t.short,
        tags: t.defaultBlocks.slice(),
      })),
    );
  }

  async getTechnologies(): Promise<TechnologyInfo[]> {
    return withCache('ai:technologies:mock', 300, async () => MOCK_TECHNOLOGIES.slice());
  }

  getQuotaStatus(): QuotaStatus {
    return { ...this.quota };
  }
}

// --------------------------------------------------------------------------
// OllamaDriver
// --------------------------------------------------------------------------

/**
 * Driver real (Phase 04). Encapsula `ollamaChatCompletion` + `guardOutput`
 * para que callers nunca precisem importar nem o provider nem o guard.
 *
 * Para os métodos não-LLM (RAG/MCP/templates/technologies) delega ao
 * MockDriver — Ollama puro não oferece esses recursos. Quando a Platform
 * externa estiver pronta, esses métodos passarão pelo PlatformDriver.
 */
export class OllamaDriver implements AIClient {
  private readonly mock = new MockDriver();
  private quota: QuotaStatus = {
    driver: 'ollama',
    remaining: null,
    limit: null,
    resetAt: null,
    updatedAt: Date.now(),
  };

  async runLLM(input: RunLLMInput): Promise<RunLLMOutput> {
    const startedAt = Date.now();
    const raw = await ollamaChatCompletion({
      model: OLLAMA_MODEL,
      messages: input.messages.map(m => ({ role: m.role, content: m.content })),
      temperature: input.temperature ?? 0.6,
      max_tokens: input.maxTokens ?? 4000,
    });
    const safe = guardOutput(raw.content);
    return {
      content: safe.text,
      tokens: raw.total_tokens ?? undefined,
      model: DEFAULT_MODEL_ID,
      latencyMs: Date.now() - startedAt,
    };
  }

  queryRAG(query: string, opts?: { k?: number; collection?: string }) {
    return this.mock.queryRAG(query, opts);
  }

  runMCP(tool: string, input: unknown) {
    return this.mock.runMCP(tool, input);
  }

  getTemplates() {
    return this.mock.getTemplates();
  }

  getTechnologies() {
    return this.mock.getTechnologies();
  }

  getQuotaStatus(): QuotaStatus {
    // Ollama has no notion of quota — return placeholder snapshot.
    return { ...this.quota };
  }
}

// --------------------------------------------------------------------------
// PlatformDriver (stub)
// --------------------------------------------------------------------------

/**
 * Stub da futura integração com a Platform externa Flow182. Hoje todas as
 * operações falham com `platform_driver_not_yet_implemented`. Quando a
 * Platform expor seus endpoints (LLM router, RAG, MCP tools, registry de
 * templates/tecnologias), esta classe é a única que precisa ser preenchida.
 */
export class PlatformDriver implements AIClient {
  private quota: QuotaStatus = {
    driver: 'platform',
    remaining: null,
    limit: null,
    resetAt: null,
    updatedAt: Date.now(),
  };

  /**
   * Hook used by future Platform implementation: parse `X-RateLimit-*`
   * style headers from upstream responses and update the snapshot.
   */
  protected updateQuotaFromHeaders(headers: Headers): void {
    const remaining = Number(headers.get('x-ratelimit-remaining'));
    const limit = Number(headers.get('x-ratelimit-limit'));
    const reset = Number(headers.get('x-ratelimit-reset'));
    this.quota = {
      driver: 'platform',
      remaining: Number.isFinite(remaining) ? remaining : null,
      limit: Number.isFinite(limit) ? limit : null,
      resetAt: Number.isFinite(reset) ? reset * 1000 : null,
      updatedAt: Date.now(),
    };
  }

  async runLLM(_input: RunLLMInput): Promise<RunLLMOutput> {
    throw new Error('platform_driver_not_yet_implemented');
  }
  async queryRAG(_query: string, _opts?: { k?: number; collection?: string }): Promise<RagResult> {
    throw new Error('platform_driver_not_yet_implemented');
  }
  async runMCP(_tool: string, _input: unknown): Promise<McpResult> {
    throw new Error('platform_driver_not_yet_implemented');
  }
  async getTemplates(): Promise<TemplateInfo[]> {
    throw new Error('platform_driver_not_yet_implemented');
  }
  async getTechnologies(): Promise<TechnologyInfo[]> {
    throw new Error('platform_driver_not_yet_implemented');
  }
  getQuotaStatus(): QuotaStatus {
    return { ...this.quota };
  }
}

// --------------------------------------------------------------------------
// Driver selection + singleton
// --------------------------------------------------------------------------

function pickDriver(): AIClient {
  const raw = (process.env.AI_CLIENT_DRIVER || 'ollama').toLowerCase();
  switch (raw) {
    case 'mock':
      return new MockDriver();
    case 'platform':
      return new PlatformDriver();
    case 'ollama':
    default:
      return new OllamaDriver();
  }
}

export const aiClient: AIClient = pickDriver();

/** Snapshot of the current driver's quota status (Phase 05). */
export function getQuotaStatus(): QuotaStatus {
  return aiClient.getQuotaStatus();
}

// --------------------------------------------------------------------------
// Provider info helpers (for routes that need to expose model metadata)
// --------------------------------------------------------------------------

export function getDefaultModelInfo(): { id: string; name: string } {
  return { id: DEFAULT_MODEL_ID, name: OLLAMA_MODEL };
}

/**
 * Best-effort liveness check do provider atual. Hoje implementado só para
 * Ollama; outros drivers retornam `false`.
 */
export async function pingProvider(): Promise<boolean> {
  try {
    const r = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
      headers: OLLAMA_API_KEY ? { Authorization: `Bearer ${OLLAMA_API_KEY}` } : {},
    });
    return r.ok;
  } catch {
    return false;
  }
}
