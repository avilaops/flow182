#!/bin/bash
# Reverts the avx rebrand back to flow182.
# Renames /opt/avx → /opt/root/avilaops/flow182, /var/log/avx → /var/log/flow182,
# updates shared/.env, replaces nginx vhost, adds redirect from avx.avilaops.com (optional),
# and tears down the avx PM2 process. Idempotent.
set -e

echo "=== 1. Stop avx pm2 if running ==="
pm2 delete avx 2>/dev/null || echo "  no pm2 process 'avx'"
pm2 delete flow182 2>/dev/null || true

echo "=== 2. Rename /opt/avx -> /opt/root/avilaops/flow182 ==="
if [ -d /opt/root/avilaops/flow182 ]; then
  echo "  /opt/root/avilaops/flow182 already exists, skipping"
elif [ -d /opt/avx ]; then
  mkdir -p /opt/root/avilaops
  mv /opt/avx /opt/root/avilaops/flow182
  if [ -L /opt/root/avilaops/flow182/current ]; then
    OLD=$(readlink /opt/root/avilaops/flow182/current)
    NEW=$(echo "$OLD" | sed 's|/opt/avx|/opt/root/avilaops/flow182|')
    ln -sfn "$NEW" /opt/root/avilaops/flow182/current
    if [ -d "$NEW" ]; then
      ln -sf /opt/root/avilaops/flow182/shared/.env "$NEW/.env"
    fi
  fi
fi

echo "=== 3. Rename /var/log/avx -> /var/log/flow182 ==="
if [ -d /var/log/flow182 ]; then
  echo "  /var/log/flow182 already exists, skipping"
elif [ -d /var/log/avx ]; then
  mv /var/log/avx /var/log/flow182
fi
mkdir -p /var/log/flow182

echo "=== 4. Patch shared/.env ==="
if [ -f /opt/root/avilaops/flow182/shared/.env ]; then
  sed -i 's|/opt/avx|/opt/root/avilaops/flow182|g; s|avx.avilaops.com|flow182.avilaops.com|g' /opt/root/avilaops/flow182/shared/.env
  # DB stays "flow182" (already correct in earlier setup)
  sed -i -E 's|(DATABASE_URL=postgresql://[^@]+@[^/]+/)avx|\1flow182|' /opt/root/avilaops/flow182/shared/.env
  echo "  current vars:"
  grep -E '^(NEXT_PUBLIC_APP_URL|DATABASE_URL|NODE_ENV|PORT)=' /opt/root/avilaops/flow182/shared/.env || true
else
  echo "  /opt/root/avilaops/flow182/shared/.env not found — make sure CI deploy has run"
fi

echo "=== 5. Replace nginx vhost ==="
cat > /etc/nginx/sites-available/flow182.avilaops.com <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name flow182.avilaops.com;
    location /.well-known/acme-challenge/ { root /var/www/html; }
    location / { return 301 https://$host$request_uri; }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name flow182.avilaops.com;

    # Cloudflare-issued origin cert OR self-signed; Cloudflare proxy handles public TLS
    ssl_certificate /etc/ssl/certs/ssl-cert-snakeoil.pem;
    ssl_certificate_key /etc/ssl/private/ssl-cert-snakeoil.key;

    client_max_body_size 50M;
    gzip on;
    gzip_types application/javascript application/json text/css text/plain;

    location / {
        proxy_pass http://127.0.0.1:3182;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
    }
}
NGINX

ln -sfn /etc/nginx/sites-available/flow182.avilaops.com /etc/nginx/sites-enabled/flow182.avilaops.com
# Drop old avx vhost if present
rm -f /etc/nginx/sites-enabled/avx.avilaops.com
rm -f /etc/nginx/sites-available/avx.avilaops.com

nginx -t && systemctl reload nginx
echo "=== nginx reloaded ==="

echo "=== 6. Done. PM2 will be (re)started by next CI deploy or run manually:"
echo "    cd /opt/root/avilaops/flow182/current && pm2 start ecosystem.config.cjs && pm2 save"
