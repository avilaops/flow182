#!/usr/bin/env bash
set -e

echo "=== 1. Stop PM2 flow182 ==="
pm2 delete flow182 || true
pm2 save || true

echo "=== 2. Clone DB flow182 -> avx ==="
EXISTS=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='avx'")
if [ "$EXISTS" = "1" ]; then
  echo "DB avx already exists, skipping clone"
else
  sudo -u postgres psql -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='flow182' AND pid<>pg_backend_pid();" || true
  sudo -u postgres psql -c "CREATE DATABASE avx WITH TEMPLATE flow182 OWNER flow182;"
fi

echo "=== 3. Rename /opt/flow182 -> /opt/avx ==="
NEW_TARGET=""
if [ -d /opt/avx ]; then
  echo "/opt/avx already exists, skipping"
else
  mv /opt/flow182 /opt/avx
  if [ -L /opt/avx/current ]; then
    OLD_TARGET=$(readlink /opt/avx/current)
    NEW_TARGET=$(echo "$OLD_TARGET" | sed 's|/opt/flow182|/opt/avx|')
    ln -sfn "$NEW_TARGET" /opt/avx/current
    echo "Re-pointed current: $OLD_TARGET -> $NEW_TARGET"
  fi
  if [ -n "$NEW_TARGET" ] && [ -L "$NEW_TARGET/.env" ]; then
    ln -sf /opt/avx/shared/.env "$NEW_TARGET/.env"
  fi
fi

echo "=== 3b. Rename /var/log/flow182 -> /var/log/avx ==="
if [ -d /var/log/avx ]; then
  echo "/var/log/avx already exists, skipping"
else
  mv /var/log/flow182 /var/log/avx
fi

echo "=== 4. Update shared/.env ==="
sed -i 's|/opt/flow182|/opt/avx|g; s|flow182.avilaops.com|avx.avilaops.com|g' /opt/avx/shared/.env
sed -i -E 's|(DATABASE_URL=postgresql://[^@]+@[^/]+/)flow182|\1avx|' /opt/avx/shared/.env
grep -E '^(NEXT_PUBLIC_APP_URL|DATABASE_URL)=' /opt/avx/shared/.env

echo "=== 5. Nginx: create avx site, disable flow182 ==="
cat > /etc/nginx/sites-available/avx.avilaops.com <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name avx.avilaops.com;

    location / {
        proxy_pass http://127.0.0.1:3182;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 90s;
    }
}
NGINX
ln -sfn /etc/nginx/sites-available/avx.avilaops.com /etc/nginx/sites-enabled/avx.avilaops.com
rm -f /etc/nginx/sites-enabled/flow182.avilaops.com
nginx -t && systemctl reload nginx

echo ""
echo "=== DONE ==="
echo "/opt:"; ls /opt/ | grep -E 'avx|flow' || true
echo "DBs:"; sudo -u postgres psql -tAc "SELECT datname FROM pg_database WHERE datname IN ('flow182','avx');"
echo "nginx sites:"; ls /etc/nginx/sites-enabled/
echo "PM2:"; pm2 list
