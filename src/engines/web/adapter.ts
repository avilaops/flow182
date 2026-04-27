import { OLLAMA_MODEL, ollamaChatCompletion, DEFAULT_MODEL_ID } from '@/core/ai/ollama';
import { buildProjectTree } from '@/core/builder/pipeline';
import { executeAction } from '@/core/mcp';
import { queryOne } from '@/infra/db';
import { listFiles, recordDeployment } from '@/modules/projects';
import { createRepoFromFiles } from '@/modules/integrations/github';
import { deployViaSSH } from '@/modules/integrations/hetzner';
import type {
  EngineAdapter,
  EngineCreateProjectInput,
  EngineCreateProjectOutput,
  EngineGenerateInput,
  EngineGenerateOutput,
} from '../types';

/**
 * WebEngineAdapter — engine padrão da plataforma: gera apps Next.js + TS
 * via builder (skeleton + blocks + schema) + iteração HTML legada via Ollama.
 *
 * Modos de operação:
 *   - generateProject: HTML iterativo (modo legado, usado pelo runBuildIteration).
 *   - createProject:   árvore Next.js modular materializada via MCP file.create
 *                      (modo Fase 04/05, usado por runFullProjectBuild ou por
 *                      callers diretos).
 */
function extractHtml(text: string): string {
  const m = text.match(/```html\n([\s\S]*?)```/);
  return m?.[1]?.trim() || '';
}

export const webEngineAdapter: EngineAdapter = {
  kind: 'web',

  async generateProject(input: EngineGenerateInput): Promise<EngineGenerateOutput> {
    const out = await ollamaChatCompletion({
      model: OLLAMA_MODEL,
      messages: input.messages,
      temperature: (input.hints?.temperature as number | undefined) ?? 0.6,
      max_tokens: (input.hints?.max_tokens as number | undefined) ?? 4000,
    });
    return {
      reply: out.content,
      artifact: extractHtml(out.content),
      model: DEFAULT_MODEL_ID,
      tokens: out.total_tokens ?? null,
    };
  },

  async createProject(
    input: EngineCreateProjectInput
  ): Promise<EngineCreateProjectOutput> {
    if (!input.templateId) {
      throw new Error('templateId required for web.createProject');
    }
    // 1. Cria a row em `projects` via MCP (audit trail).
    const created = await executeAction({
      type: 'project.create',
      userId: input.userId,
      payload: { name: input.name, description: input.description ?? null },
    });
    if (!created.ok) throw new Error(`project.create failed: ${created.error}`);
    const projectId = Number(created.data.projectId);
    const slug = String(created.data.slug);

    // 2. Materializa skeleton Next.js + blocos + schema como ProjectTree.
    const tree = buildProjectTree({
      templateId: input.templateId,
      blockIds: input.blockIds ?? [],
      vars: { name: input.name, slug, purpose: input.description ?? '' },
      schemaSql: input.schemaSql ?? null,
    });

    // 3. Persiste cada arquivo via MCP file.create (best-effort).
    for (const f of tree.files) {
      const r = await executeAction({
        type: 'file.create',
        userId: input.userId,
        projectId,
        payload: {
          path: f.path,
          content: f.content,
          language: f.language ?? null,
        },
      });
      if (!r.ok) {
        console.warn(`[engine:web] file.create failed: ${f.path}: ${r.error}`);
      }
    }

    return { projectId, slug };
  },

  async build(_projectId: string): Promise<void> {
    // Web apps gerados hoje são HTML estático / Next.js padrão — sem step de build próprio.
    // Quando o pipeline incluir Vercel/CI, este método dispara via /modules/integrations.
  },

  async deploy(projectIdStr: string): Promise<void> {
    const projectId = Number(projectIdStr);
    if (!Number.isFinite(projectId) || projectId <= 0) {
      throw new Error('invalid projectId');
    }
    const proj = await queryOne<{ user_id: number; slug: string; name: string }>(
      `SELECT user_id, slug, name FROM projects WHERE id = $1`,
      [projectId]
    );
    if (!proj) throw new Error(`project ${projectId} not found`);

    const files = await listFiles(projectId);
    if (files.length === 0) {
      console.warn('[engine:web] deploy: no files to deploy');
      return;
    }
    const fileMap = files.map((f) => ({ path: f.path, content: f.content }));
    const subdomain = `proj${projectId}`;

    // GitHub best-effort (cria repo em avilainc/<slug> se user tem acesso à org)
    try {
      const r = await createRepoFromFiles(proj.user_id, proj.slug, fileMap, {
        description: proj.name,
        private: false,
        org: 'avilainc', // Tenta criar em org; fallback user/<slug> se sem acesso
      });
      await recordDeployment({
        projectId,
        provider: 'github',
        url: r.htmlUrl,
        commitSha: r.commitSha,
        status: 'ok',
        metadata: { repo: r.repo },
      });
      console.log(`[engine:web] deploy: GitHub repo criado ${r.repo}`);
    } catch (err) {
      await recordDeployment({
        projectId,
        provider: 'github',
        url: null,
        commitSha: null,
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
      console.warn('[engine:web] deploy: GitHub falhou:', err);
    }

    // Hetzner SSH deploy best-effort
    try {
      const r = await deployViaSSH({
        subdomain,
        projectId,
        files: fileMap,
        userId: proj.user_id,
      });
      await recordDeployment({
        projectId,
        provider: 'hetzner',
        url: r.url,
        commitSha: null,
        status: r.status,
        error: r.error ?? null,
        metadata: r.metadata ?? { subdomain },
      });
      console.log(`[engine:web] deploy: Hetzner → ${r.url} (${r.status})`);
    } catch (err) {
      await recordDeployment({
        projectId,
        provider: 'hetzner',
        url: `https://${subdomain}.avilaops.com`,
        commitSha: null,
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
        metadata: { subdomain },
      });
      console.warn('[engine:web] deploy: Hetzner falhou:', err);
    }
  },
};
