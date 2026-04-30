# Flow 182 — Deploy (sem Docker)

Deploy direto Node 20 + PM2 + Postgres 18 nativo no servidor Hetzner.

**Opções de proxy:**
- ✅ **Cloudflare Tunnel** (recomendado) — Tunnel seguro sem expor porta, SSL automático
- ⚠️ **Caddy** (alternativa) — Reverse proxy tradicional com Let's Encrypt

## 1. Setup do servidor (uma vez)

```bash
# Node 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt-get install -y nodejs

# PM2 + auto-start
sudo npm i -g pm2
sudo pm2 startup systemd -u root --hp /root
sudo mkdir -p /var/log/flow182 /opt/flow182

# Postgres 18: criar DB
sudo -u postgres psql <<'SQL'
CREATE USER flow182 WITH PASSWORD 'TROCAR';
CREATE DATABASE flow182 OWNER flow182;
SQL
```

## 2. Secrets GitHub (Settings → Secrets → Actions)

| Secret | Valor |
|--------|-------|
| `SSH_PRIVATE_KEY` | conteúdo de `~/.ssh/hetzner_new` |
| `SSH_HOST` | `178.104.195.66` |
| `SSH_USER` | `root` |
| `DATABASE_URL` | `postgresql://flow182:TROCAR@127.0.0.1:5432/flow182` |
| `PG_SUPERPASSWORD` | senha do user `postgres` no servidor (para aplicar schema.sql) |
| `GROQ_API_KEY` | `gsk_...` |
| `JWT_SECRET` | `openssl rand -base64 32` |
| `CLOUDFLARE_API_TOKEN` | token Zone:DNS:Edit |
| `CLOUDFLARE_ZONE_ID` | zone id de avilaops.com |

## 3. Caddy reverse proxy

Conteúdo de [`Caddyfile`](Caddyfile):

```
flow182.avilaops.com {
    reverse_proxy localhost:3182
    encode zstd gzip
}
```

Ativar:

```bash
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile.d/flow182
sudo systemctl reload caddy
```

## 4. Deploy

```bash
git push origin main
```

O workflow faz:

1. `npm ci && npm run build` — empacota `.next/standalone` + static + db + scripts
2. SSH upload → `/opt/root/avilaops/flow182/releases/<timestamp>/`
3. Aplica `db/schema.sql` (idempotente, `CREATE IF NOT EXISTS`)
4. Symlink `/opt/root/avilaops/flow182/current` → release nova
5. `pm2 startOrReload` — reload zero-downtime
6. Mantém últimas 5 releases
7. Atualiza DNS A `flow182.avilaops.com` no Cloudflare (proxied laranja)

## 5. Verificação

```bash
curl https://flow182.avilaops.com/api/health
# {"status":"ok","service":"flow182"}

ssh root@178.104.195.66 "pm2 status flow182"
```

## 6. Rollback

```bash
ssh root@178.104.195.66
ls /opt/root/avilaops/flow182/releases/
ln -sfn /opt/root/avilaops/flow182/releases/<anterior> /opt/root/avilaops/flow182/current
pm2 reload flow182
```

## 7. Manual

```bash
ssh root@178.104.195.66
cd /opt/root/avilaops/flow182/current
pm2 reload flow182
pm2 logs flow182
```
