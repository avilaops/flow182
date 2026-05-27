/**
 * EngineAdapter — contrato genérico de uma "capability layer" da plataforma.
 *
 * Cada engine implementa o mesmo contrato e é registrada no orchestrator
 * (src/core/orchestrator). O core de IA decide o tipo de experiência
 * ("web saas", "xr scene", "gpu compute", "simulation") e o registry
 * resolve o adapter correto — o core nunca conhece a tecnologia concreta.
 *
 * Capability map (fases de evolução da empresa):
 *   - web      → Next.js / SaaS / dashboards            (FASE 1, hoje)
 *   - 3d       → A-Frame / Three.js / WebXR             (FASE 2)
 *   - gpu      → WebGPU / shaders / visualização        (FASE 3)
 *   - unity    → Unity (game / simulation)              (FASE 4)
 *   - unreal   → Unreal Engine / AAA pipeline           (FASE 5)
 *   - simulation → alias semântico (resolvido p/ unity/unreal por hint)
 */

export type EngineKind =
  | 'web'
  | '3d'
  | 'gpu'
  | 'unity'
  | 'unreal'
  | 'simulation';

export interface EngineGenerateInput {
  /** Prompt completo (system + contexto + último turno do usuário). */
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  /** Template fixo escolhido pelo orchestrator (saas/landing/internal/…). */
  templateId?: string | null;
  /** IDs de blocos pré-aprovados que a engine deve compor. */
  blockIds?: string[];
  /** Schema de dados acordado (SQL CREATE TABLE) — engines de dados usam. */
  schemaSql?: string | null;
  /** Hints extras (model id, temperature, etc). */
  hints?: Record<string, unknown>;
}

export interface EngineGenerateOutput {
  /** Texto bruto retornado pelo LLM (para logs/auditoria). */
  reply: string;
  /** Artefato gerado (HTML, GLTF, kernel, …) — depende da engine. */
  artifact: string;
  /** Modelo efetivamente usado. */
  model: string;
  /** Tokens consumidos, se disponível. */
  tokens: number | null;
}

export interface EngineCreateProjectInput {
  userId: number;
  name: string;
  description?: string | null;
  /** Hints opcionais vindos do orchestrator (template, blocos, schema). */
  templateId?: string | null;
  blockIds?: string[];
  schemaSql?: string | null;
}

export interface EngineCreateProjectOutput {
  projectId: number;
  slug: string;
}

export interface EngineGenerateComponentInput {
  componentName: string;
  description: string;
  /** Contexto opcional do projeto pai. */
  projectId?: number | null;
  hints?: Record<string, unknown>;
}

export interface EngineGenerateComponentOutput {
  /** Artefato do componente (JSX, .prefab, .uasset path, etc). */
  artifact: string;
  model: string;
  tokens: number | null;
}

/**
 * Contrato canônico. `generateProject` é obrigatório (todas as engines
 * geram artefato principal). `createProject` / `generateComponent` são
 * opcionais para permitir adoção incremental — engines-stub
 * (3d/gpu/unity/unreal) podem implementar só o esqueleto enquanto não há
 * pipeline real.
 */
export interface EngineAdapter {
  readonly kind: EngineKind;

  /** Gera/refina o artefato principal (HTML, scene, shader, .unity, …). */
  generateProject(input: EngineGenerateInput): Promise<EngineGenerateOutput>;

  /** Cria projeto no storage da plataforma (DB + estrutura inicial). */
  createProject?(input: EngineCreateProjectInput): Promise<EngineCreateProjectOutput>;

  /** Gera um componente isolado dentro de um projeto existente. */
  generateComponent?(
    input: EngineGenerateComponentInput
  ): Promise<EngineGenerateComponentOutput>;

  /** Build do artefato (compile, bundle, lighting bake, …). */
  build(projectId: string): Promise<void>;

  /** Deploy do artefato (host, store, CDN, …). */
  deploy(projectId: string): Promise<void>;
}
