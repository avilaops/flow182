set -e
ls /etc/nginx/sites-enabled/ 2>/dev/null
echo --- existing avilaops configs ---
ls /etc/nginx/sites-available/ 2>/dev/null | head
echo --- check certbot ---
which certbot || true
echo --- write flow182 nginx site ---
cat > /etc/nginx/sites-available/flow182.avilaops.com <<'NGX'
server {
    listen 80;
    listen [::]:80;
    server_name flow182.avilaops.com;

    # Cloudflare proxies traffic so SSL terminates on CF; we listen plain HTTP behind CF
    # If CF is in "Full" or "Full strict", you'll need certs. For now: HTTP.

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
NGX
ln -sf /etc/nginx/sites-available/flow182.avilaops.com /etc/nginx/sites-enabled/flow182.avilaops.com
nginx -t
systemctl reload nginx
echo --- test local ---
curl -s -H 'Host: flow182.avilaops.com' http://127.0.0.1/api/health
echo
