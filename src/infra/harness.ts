import 'server-only';

/**
 * Harness (Gitness) Integration Client
 * 
 * Integra Flow182 com Harness DevOps Platform para:
 * - Criar repositórios Git automaticamente
 * - Fazer commits de código gerado
 * - Configurar pipelines CI/CD
 * - Deploy de aplicações
 */

interface HarnessConfig {
  baseUrl: string;
  adminEmail: string;
  adminPassword: string;
}

interface Repository {
  uid: string;
  path: string;
  description: string;
  is_public: boolean;
  default_branch: string;
  git_url: string;
}

interface CreateRepositoryRequest {
  uid: string;
  description?: string;
  is_public?: boolean;
  default_branch?: string;
}

interface CommitRequest {
  branch: string;
  message: string;
  actions: Array<{
    action: 'create' | 'update' | 'delete';
    path: string;
    content?: string;
  }>;
}

interface Pipeline {
  uid: string;
  name: string;
  description?: string;
  config: string; // YAML pipeline configuration
}

class HarnessClient {
  private baseUrl: string;
  private adminEmail: string;
  private adminPassword: string;
  private accessToken: string | null = null;

  constructor(config: HarnessConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.adminEmail = config.adminEmail;
    this.adminPassword = config.adminPassword;
  }

  /**
   * Autentica no Harness e obtém token de acesso
   */
  private async authenticate(): Promise<string> {
    if (this.accessToken) {
      return this.accessToken;
    }

    try {
      const response = await fetch(`${this.baseUrl}/api/v1/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          login_identifier: this.adminEmail,
          password: this.adminPassword,
        }),
      });

      if (!response.ok) {
        throw new Error(`Harness authentication failed: ${response.status}`);
      }

      const data = await response.json();
      this.accessToken = data.access_token;
      
      if (!this.accessToken) {
        throw new Error('No access token returned from Harness');
      }

      console.log('[harness] Authenticated successfully');
      return this.accessToken;
    } catch (error: any) {
      console.error('[harness] Authentication error:', error.message);
      throw error;
    }
  }

  /**
   * Faz requisição autenticada ao Harness
   */
  private async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const token = await this.authenticate();

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Harness API error (${response.status}): ${error}`);
    }

    return response.json();
  }

  /**
   * Cria um novo repositório Git
   */
  async createRepository(
    spacePath: string,
    repoData: CreateRepositoryRequest
  ): Promise<Repository> {
    console.log(`[harness] Creating repository: ${spacePath}/${repoData.uid}`);

    const repository = await this.request<Repository>(
      `/api/v1/spaces/${spacePath}/repos`,
      {
        method: 'POST',
        body: JSON.stringify({
          uid: repoData.uid,
          description: repoData.description || '',
          is_public: repoData.is_public ?? false,
          default_branch: repoData.default_branch || 'main',
        }),
      }
    );

    console.log(`[harness] Repository created: ${repository.git_url}`);
    return repository;
  }

  /**
   * Faz commit de arquivos no repositório
   */
  async commit(
    spacePath: string,
    repoUid: string,
    commitData: CommitRequest
  ): Promise<void> {
    console.log(`[harness] Committing to ${spacePath}/${repoUid} on ${commitData.branch}`);

    await this.request(
      `/api/v1/repos/${spacePath}/${repoUid}/commits`,
      {
        method: 'POST',
        body: JSON.stringify({
          branch: commitData.branch,
          title: commitData.message,
          message: commitData.message,
          actions: commitData.actions,
        }),
      }
    );

    console.log(`[harness] Commit successful: ${commitData.message}`);
  }

  /**
   * Cria um pipeline CI/CD
   */
  async createPipeline(
    spacePath: string,
    repoUid: string,
    pipelineData: Pipeline
  ): Promise<Pipeline> {
    console.log(`[harness] Creating pipeline: ${pipelineData.uid}`);

    const pipeline = await this.request<Pipeline>(
      `/api/v1/repos/${spacePath}/${repoUid}/pipelines`,
      {
        method: 'POST',
        body: JSON.stringify(pipelineData),
      }
    );

    console.log(`[harness] Pipeline created: ${pipeline.uid}`);
    return pipeline;
  }

  /**
   * Executa um pipeline
   */
  async executePipeline(
    spacePath: string,
    repoUid: string,
    pipelineUid: string,
    branch: string = 'main'
  ): Promise<{ execution_number: number }> {
    console.log(`[harness] Executing pipeline: ${pipelineUid}`);

    const execution = await this.request<{ execution_number: number }>(
      `/api/v1/repos/${spacePath}/${repoUid}/pipelines/${pipelineUid}/executions`,
      {
        method: 'POST',
        body: JSON.stringify({ branch }),
      }
    );

    console.log(`[harness] Pipeline execution started: #${execution.execution_number}`);
    return execution;
  }

  /**
   * Lista repositórios de um space
   */
  async listRepositories(spacePath: string): Promise<Repository[]> {
    const response = await this.request<Repository[]>(
      `/api/v1/spaces/${spacePath}/repos`
    );
    return response;
  }

  /**
   * Webhook: processa eventos do Harness
   */
  static async handleWebhook(event: any): Promise<void> {
    console.log('[harness] Webhook received:', event.type);

    switch (event.type) {
      case 'push':
        console.log(`[harness] Push to ${event.repository.path}:${event.ref}`);
        break;
      case 'branch_created':
        console.log(`[harness] Branch created: ${event.ref}`);
        break;
      case 'pull_request':
        console.log(`[harness] Pull request ${event.action}: #${event.number}`);
        break;
      case 'pipeline_completed':
        console.log(`[harness] Pipeline ${event.status}: ${event.pipeline.uid}`);
        break;
      default:
        console.log(`[harness] Unhandled event type: ${event.type}`);
    }
  }
}

// Singleton instance
let harnessClient: HarnessClient | null = null;

/**
 * Obtém instância do cliente Harness
 */
export function getHarnessClient(): HarnessClient | null {
  const baseUrl = process.env.HARNESS_URL;
  const adminEmail = process.env.HARNESS_ADMIN_EMAIL;
  const adminPassword = process.env.HARNESS_ADMIN_PASSWORD;

  if (!baseUrl || !adminEmail || !adminPassword) {
    console.warn('[harness] Harness not configured - deployment disabled');
    return null;
  }

  if (!harnessClient) {
    harnessClient = new HarnessClient({
      baseUrl,
      adminEmail,
      adminPassword,
    });
  }

  return harnessClient;
}

export { HarnessClient };
export type { Repository, CreateRepositoryRequest, CommitRequest, Pipeline };
