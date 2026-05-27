import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getProject } from '@/modules/projects';
import { deployToHarness, updateDeployment } from '@/modules/deployment';
import { query } from '@/infra/db';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ProjectFile = {
  path: string;
  content: string;
};

async function getProjectFiles(projectId: number): Promise<ProjectFile[]> {
  return query<ProjectFile>(
    `SELECT path, content
       FROM project_files
      WHERE project_id = $1
      ORDER BY path ASC`,
    [projectId],
  );
}

/**
 * POST /api/deploy/:projectId
 * 
 * Deploya ou atualiza um projeto no Harness
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { projectId: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
    }

    // Rate limit: 10 deploys por hora por usuário
    const rl = await rateLimit(`deploy:user:${user.id}`, 10, 3600);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Limite de deployments excedido. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.` },
        { status: 429, headers: rateLimitHeaders(rl) }
      );
    }

    const projectId = parseInt(params.projectId, 10);
    if (isNaN(projectId)) {
      return NextResponse.json({ error: 'Invalid project ID' }, { status: 400 });
    }

    // Buscar projeto
    const project = await getProject(user.id, projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Buscar arquivos do projeto
    const files = await getProjectFiles(projectId);
    if (files.length === 0) {
      return NextResponse.json(
        { error: 'Projeto não possui arquivos para deployar' },
        { status: 400 }
      );
    }

    // Verificar se já existe deployment
    const [existingDeployment] = await query<{ id: number }>(
      'SELECT id FROM deployments WHERE project_id = $1 ORDER BY id DESC LIMIT 1',
      [projectId]
    );

    let result;
    
    if (existingDeployment) {
      // Atualizar deployment existente
      result = await updateDeployment({
        projectId,
        projectName: project.name,
        projectSlug: project.slug,
        files: files.map((f) => ({
          path: f.path,
          content: f.content,
        })),
        userId: user.id,
      });
    } else {
      // Criar novo deployment
      result = await deployToHarness({
        projectId,
        projectName: project.name,
        projectSlug: project.slug,
        files: files.map((f) => ({
          path: f.path,
          content: f.content,
        })),
        userId: user.id,
      });
    }

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Deployment failed' },
        { status: 500 }
      );
    }

    // Salvar deployment no banco de dados
    const [deployment] = await query<{ id: number; url: string }>(
      `INSERT INTO deployments 
       (project_id, user_id, provider, status, url, repository_url, deployed_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       RETURNING id, url`,
      [
        projectId,
        user.id,
        'harness',
        'success',
        result.deploymentUrl,
        result.repositoryUrl || null,
      ]
    );

    // Atualizar preview_url do projeto
    await query(
      'UPDATE projects SET preview_url = $1, updated_at = NOW() WHERE id = $2',
      [result.deploymentUrl, projectId]
    );

    return NextResponse.json({
      success: true,
      deployment: {
        id: deployment.id,
        url: deployment.url,
        repositoryUrl: result.repositoryUrl,
      },
    });
  } catch (error: any) {
    console.error('[api/deploy] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/deploy/:projectId
 * 
 * Lista deployments de um projeto
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { projectId: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
    }

    const projectId = parseInt(params.projectId, 10);
    if (isNaN(projectId)) {
      return NextResponse.json({ error: 'Invalid project ID' }, { status: 400 });
    }

    // Verificar se projeto pertence ao usuário
    const project = await getProject(user.id, projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Buscar deployments
    const deployments = await query(
      `SELECT id, provider, status, url, repository_url, deployed_at, error_message
       FROM deployments
       WHERE project_id = $1
       ORDER BY deployed_at DESC
       LIMIT 20`,
      [projectId]
    );

    return NextResponse.json({ deployments });
  } catch (error: any) {
    console.error('[api/deploy] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
