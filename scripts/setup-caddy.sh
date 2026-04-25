set -e
echo --- check existing reverse proxy ---
ss -tlnp | grep -E ':80|:443' || echo "no proxy listening"
which caddy nginx 2>/dev/null
echo
if command -v caddy >/dev/null; then
  echo "Caddy already installed"
else
  echo --- install Caddy ---
  apt-get update -y >/dev/null
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl >/dev/null
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y >/dev/null
  apt-get install -y caddy >/dev/null
fi
echo --- check if 80/443 already used by something else ---
ss -tlnp | grep -E ':(80|443) ' || true
echo --- write Caddyfile (append flow182 site) ---
mkdir -p /etc/caddy/sites
cat > /etc/caddy/sites/flow182.conf <<'CADDY'
flow182.avilaops.com {
    reverse_proxy 127.0.0.1:3182
    encode zstd gzip
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        Referrer-Policy "strict-origin-when-cross-origin"
    }
}
CADDY
# Ensure main Caddyfile imports sites
if ! grep -q "import /etc/caddy/sites" /etc/caddy/Caddyfile 2>/dev/null; then
  echo 'import /etc/caddy/sites/*.conf' >> /etc/caddy/Caddyfile
fi
echo --- reload Caddy ---
systemctl enable caddy >/dev/null 2>&1 || true
systemctl restart caddy
sleep 2
systemctl is-active caddy
echo --- listening ---
ss -tlnp | grep -E ':(80|443) '
