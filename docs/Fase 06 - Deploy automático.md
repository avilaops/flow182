Você está implementando o pipeline de Deploy automático do Flow182.

Objetivo:
Tornar `engine.deploy(projectId)` real para a engine `web`, publicando o app
gerado no servidor Hetzner (padrão avilainc: SSH + PM2 + Caddy + Cloudflare),
com código persistido em repositório GitHub org avilainc.

Requisitos:

1. Criar:
- /src/modules/integrations/hetzner/index.ts
- /src/modules/projects/deployments.ts
- /src/db/migrations/007_deployments.sql
- /src/app/api/projects/[id]/deploy/route.ts

2. Tabela `deployments`:
- id (BIGSERIAL PK)
- project_id (FK projects ON DELETE CASCADE)
- provider ('github' | 'hetzner')
- url (texto, pode ser null durante pending, ex: https://proj5.avilaops.com)
- commit_sha (texto, pode ser null)
- status ('pending' | 'ok' | 'error')
- error (texto, opcional)
- metadata (JSONB: { subdomain, port, workflow_run_id, release_timestamp, ... })
- created_at, updated_at
- Índices: (project_id, created_at DESC), (project_id, provider, status)

3. /src/modules/integrations/hetzner/index.ts (NOVO):
- getHetznerConfig(): lê env HETZNER_SSH_HOST, HETZNER_SSH_USER,
  HETZNER_SSH_PRIVATE_KEY (conteúdo inline). Retorna { host, user, privateKey }
  ou null se não configurado.
- deployViaSSH({ subdomain, projectId, files, userId }):
  1. Cria tarball com files + ecosystem.config.cjs (PORT=3182+projectId)
  2. SSH upload → /opt/flow182-projects/releases/<subdomain>-<timestamp>/
  3. Symlink /opt/flow182-projects/<subdomain>/current → release nova
  4. PM2 startOrReload flow182-<subdomain>
  5. Retorna { url, status: 'ok'|'error', error? }
- updateCaddyConfig(subdomain, port): SSH append/update
  /etc/caddy/Caddyfile.d/flow182-projects, depois sudo systemctl reload caddy.
- updateCloudflareRecord(subdomain, ipAddress): se CLOUDFLARE_API_TOKEN +
  CLOUDFLARE_ZONE_ID existirem, cria/atualiza A record <subdomain>.avilaops.com
  → ipAddress (proxied). API Cloudflare v4. Best-effort.

4. /src/modules/integrations/github/index.ts (ESTENDER):
- createRepoFromFiles(userId, repoName, files, opts?: { org?, private? }):
  Git Data API: blobs → tree → commit → update ref main.
  Se opts.org='avilainc' e user tem acesso, cria em avilainc/<repoName>,
  senão em <username>/<repoName>.
  Retorna { fullName, url, commitSha }.
- createPullRequest(userId, repoFullName, head, base, title, body):
  POST /repos/{owner}/{repo}/pulls. Retorna { number, url }.
- triggerWorkflow(userId, repoFullName, workflow, ref, inputs?):
  POST /repos/{owner}/{repo}/actions/workflows/{workflow}/dispatches.
  Dispara workflow_dispatch. Retorna { ok: true } ou throw.

5. /src/modules/projects/deployments.ts (NOVO):
- recordDeployment({ projectId, provider, url, commitSha?, status, error?, metadata? })
- listDeployments(projectId, limit=20)
- syncDeploymentStatus(userId, deploymentId):
  Se provider='hetzner' + status='pending', tenta SSH health check
  (curl localhost:<port>/api/health). Se 200 → UPDATE status='ok'.
  Se provider='github', verifica workflow run via API se workflow_run_id presente.

6. webEngineAdapter.deploy(projectId):
- ler project (user_id, slug, name) + listFiles(projectId)
- subdomain = `proj${projectId}` ou slug sanitizado
- **Opção A (GitHub Actions — preferencial)**:
  1. createRepoFromFiles(userId, `flow182-${subdomain}`, files, { org: 'avilainc' })
  2. Adiciona .github/workflows/deploy.yml (template adaptado do flow182 principal)
  3. triggerWorkflow(userId, fullName, 'deploy.yml', 'main')
  4. recordDeployment({ provider: 'github', metadata: { subdomain, workflow } })
- **Opção B (SSH direto — fallback)**:
  Se sem GitHub token ou Opção A falhou:
  1. deployViaSSH({ subdomain, projectId, files, userId })
  2. recordDeployment({ provider: 'hetzner', url, status, metadata: { subdomain, timestamp } })
- Retorna lista de deployments criados.

7. MCP executor (/src/core/mcp/executor.ts):
- action 'github.create_pr': createPullRequest(userId, payload.repo, ...)
- action 'github.trigger_workflow': triggerWorkflow(userId, payload.repo, ...)
- validators: requirePayloadString para repo, head, base, title (PR) e
  repo, workflow, ref (workflow)

8. Endpoint /api/projects/:id/deploy:
- POST: autenticado + ownership (getProject). Rate-limit deploy:${user.id}
  (5 req / 5min). executeAction('project.deploy', { engine: 'web' }).
  Retorna { result, deployments }.
- GET: listDeployments(id, 5). Para cada row status='pending', dispara
  syncDeploymentStatus best-effort (Promise.all). Retorna lista atualizada.

Regras:
- NUNCA expor SSH keys ou tokens no cliente.
- Deploy Hetzner é opcional (se sem SSH config, skip).
- Deploy GitHub Actions é preferencial (CI/CD robusto, usa workflow já pronto).
- Cada projeto: subdomain único proj<id>.avilaops.com, port = 3182 + projectId.
- PM2 ecosystem.config.cjs: PORT, HOSTNAME=0.0.0.0, NODE_ENV=production.
- Logs: console.log('[deployments:hetzner] ...'), '[deployments:github] ...'
- Best-effort: erro em um provider não bloqueia o outro.

Objetivo final:
Usuário clica "Deploy" → backend cria repo GitHub em avilainc/<nome> com
workflow deploy.yml → GitHub Actions faz build + SSH upload para Hetzner →
PM2 reload → Caddy config atualizado → Cloudflare DNS criado →
URL https://projN.avilaops.com acessível. Fallback: se sem GitHub, SSH direto.
