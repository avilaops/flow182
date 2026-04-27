# nginx — Flow 182

A configuração de produção do Flow 182 vive aqui (infra-as-code).

## Como funciona

- O arquivo `flow182.avilaops.com.conf` é versionado.
- O workflow `.github/workflows/deploy.yml` (passo "Sync nginx config") copia este
  arquivo para `/etc/nginx/sites-available/flow182.avilaops.com` no servidor,
  cria o symlink em `sites-enabled/`, valida com `nginx -t` e dá `systemctl reload nginx`.
- A regra é tocada apenas no Flow 182 — outros sites (avx, docs, etc.) ficam intactos.

## Como mudar

1. Edite `infra/nginx/flow182.avilaops.com.conf`
2. `git push` → o deploy aplica.

## Segurança

- TLS termina no Cloudflare (proxy laranja). Origin escuta em HTTP/80.
- `client_max_body_size 50M` para upload de assets.
