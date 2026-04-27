#!/bin/bash
set -e
cat > /etc/nginx/sites-available/flow182.avilaops.com <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name flow182.avilaops.com;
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

# Drop https vhost we created earlier (Cloudflare terminates TLS, origin uses HTTP)
ln -sfn /etc/nginx/sites-available/flow182.avilaops.com /etc/nginx/sites-enabled/flow182.avilaops.com

# Optional: redirect old avx.avilaops.com → flow182.avilaops.com
cat > /etc/nginx/sites-available/avx-redirect <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name avx.avilaops.com;
    return 301 https://flow182.avilaops.com$request_uri;
}
NGINX
ln -sfn /etc/nginx/sites-available/avx-redirect /etc/nginx/sites-enabled/avx-redirect

nginx -t
systemctl reload nginx
echo "---test public---"
sleep 1
curl -skIL https://flow182.avilaops.com/api/health 2>&1 | grep -iE '^(HTTP|server|location)' | head -10
echo "---test home---"
curl -skIL https://flow182.avilaops.com/ 2>&1 | grep -iE '^(HTTP|server|location|content-type)' | head -10
