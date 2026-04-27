#!/bin/bash
set -e
REL=$(readlink /opt/flow182/current)
echo "Release: $REL"
if [ ! -f "$REL/ecosystem.config.cjs" ]; then
  echo "No ecosystem.config.cjs in release — using fresh template"
  cat > "$REL/ecosystem.config.cjs" <<'CFG'
const fs = require('fs');
const envPath = '/opt/flow182/shared/.env';
const env = { NODE_ENV: 'production' };
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
module.exports = {
  apps: [{
    name: 'flow182',
    script: 'server.js',
    cwd: '/opt/flow182/current',
    instances: 1,
    exec_mode: 'fork',
    env,
    max_memory_restart: '512M',
    out_file: '/var/log/flow182/out.log',
    error_file: '/var/log/flow182/err.log',
  }],
};
CFG
else
  sed -i "s|/opt/avx|/opt/flow182|g; s|/var/log/avx|/var/log/flow182|g; s|name: 'avx'|name: 'flow182'|g; s|name:\"avx\"|name:\"flow182\"|g" "$REL/ecosystem.config.cjs"
fi

mkdir -p /var/log/flow182
ln -sf /opt/flow182/shared/.env "$REL/.env" 2>/dev/null || true

cd "$REL"
pm2 delete flow182 2>/dev/null || true
pm2 start ecosystem.config.cjs
pm2 save

sleep 4
echo '---pm2---'
pm2 list | head -7
echo '---app on 3182---'
curl -sI http://127.0.0.1:3182/api/health | head -2 || echo "no response"
echo '---public---'
curl -skIL https://flow182.avilaops.com/api/health 2>&1 | grep -E '^(HTTP|location|server)' | head -6
