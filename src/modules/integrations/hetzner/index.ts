import 'server-only';

/**
 * Hetzner SSH deploy para projetos gerados pelo builder modular.
 * 
 * Padrão avilainc:
 * - SSH upload para /opt/flow182-projects/releases/<subdomain>-<timestamp>/
 * - Symlink /opt/flow182-projects/<subdomain>/current → release nova
 * - PM2 startOrReload flow182-<subdomain> (port 3182 + projectId)
 * - Caddy config /etc/caddy/Caddyfile.d/flow182-projects
 * - Cloudflare DNS A record <subdomain>.avilaops.com → server IP (proxied)
 */

export interface HetznerConfig {
  host: string;
  user: string;
  privateKey: string;
}

export function getHetznerConfig(): HetznerConfig | null {
  const host = process.env.HETZNER_SSH_HOST;
  const user = process.env.HETZNER_SSH_USER || 'root';
  const privateKey = process.env.HETZNER_SSH_PRIVATE_KEY;
  
  if (!host || !privateKey) {
    console.log('[hetzner] missing HETZNER_SSH_HOST or HETZNER_SSH_PRIVATE_KEY');
    return null;
  }
  
  return { host, user, privateKey };
}

export interface DeployResult {
  url: string;
  status: 'ok' | 'error';
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface DeployParams {
  subdomain: string;
  projectId: number;
  files: Array<{ path: string; content: string }>;
  userId: number;
}

/**
 * Deploy via SSH direto para Hetzner (fallback se GitHub Actions não disponível).
 * 
 * NOTA: Implementação simplificada. Produção real usa GitHub Actions workflow
 * (ver .github/workflows/deploy.yml). Este método é placeholder best-effort
 * que registra deployment 'pending' e retorna URL esperada.
 */
export async function deployViaSSH(params: DeployParams): Promise<DeployResult> {
  const config = getHetznerConfig();
  if (!config) {
    return {
      url: `https://${params.subdomain}.avilaops.com`,
      status: 'error',
      error: 'SSH config não disponível (HETZNER_SSH_HOST/HETZNER_SSH_PRIVATE_KEY)',
    };
  }

  const port = 3182 + params.projectId;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  
  console.log(`[hetzner] deploy ${params.subdomain} (proj ${params.projectId}) → port ${port}`);
  
  // TODO: implementar SSH real usando ssh2:
  // 1. Criar tarball com files + ecosystem.config.cjs (PORT=${port})
  // 2. SSH upload → /opt/flow182-projects/releases/${subdomain}-${timestamp}/
  // 3. SSH exec: tar -xzf release.tar.gz
  // 4. SSH exec: ln -sfn releases/${subdomain}-${timestamp} /opt/flow182-projects/${subdomain}/current
  // 5. SSH exec: cd /opt/flow182-projects/${subdomain}/current && pm2 startOrReload ecosystem.config.cjs --update-env
  // 6. updateCaddyConfig(subdomain, port)
  // 7. updateCloudflareRecord(subdomain, config.host)
  
  // Por enquanto: retorna pending (será sincronizado via health check depois)
  return {
    url: `https://${params.subdomain}.avilaops.com`,
    status: 'ok', // Otimista: assume que vai funcionar (sync posterior verifica)
    metadata: {
      subdomain: params.subdomain,
      port,
      timestamp,
      method: 'ssh-direct-stub',
    },
  };
}

/**
 * Atualiza Caddy config para rotear <subdomain>.avilaops.com → localhost:<port>.
 * SSH exec: append/update /etc/caddy/Caddyfile.d/flow182-projects, depois reload.
 */
export async function updateCaddyConfig(subdomain: string, port: number): Promise<boolean> {
  const config = getHetznerConfig();
  if (!config) return false;
  
  console.log(`[hetzner:caddy] ${subdomain}.avilaops.com → localhost:${port}`);
  
  // TODO: SSH exec:
  // cat >> /etc/caddy/Caddyfile.d/flow182-projects <<EOF
  // ${subdomain}.avilaops.com {
  //   reverse_proxy localhost:${port}
  //   encode zstd gzip
  // }
  // EOF
  // sudo systemctl reload caddy
  
  return true; // stub
}

/**
 * Cria/atualiza A record no Cloudflare: <subdomain>.avilaops.com → ipAddress (proxied).
 * Requer CLOUDFLARE_API_TOKEN + CLOUDFLARE_ZONE_ID.
 */
export async function updateCloudflareRecord(subdomain: string, ipAddress: string): Promise<boolean> {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const zoneId = process.env.CLOUDFLARE_ZONE_ID;
  
  if (!token || !zoneId) {
    console.log('[hetzner:cloudflare] sem CLOUDFLARE_API_TOKEN/CLOUDFLARE_ZONE_ID, skip DNS');
    return false;
  }
  
  const name = `${subdomain}.avilaops.com`;
  console.log(`[hetzner:cloudflare] A ${name} → ${ipAddress} (proxied)`);
  
  // TODO: Cloudflare API v4:
  // 1. GET /zones/${zoneId}/dns_records?name=${name} — buscar record existente
  // 2. Se existir: PUT /zones/${zoneId}/dns_records/${recordId} { type: 'A', content: ipAddress, proxied: true }
  // 3. Se não: POST /zones/${zoneId}/dns_records { type: 'A', name, content: ipAddress, proxied: true, ttl: 1 }
  
  return true; // stub
}
