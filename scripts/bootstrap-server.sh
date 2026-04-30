#!/bin/bash
set -e
echo '=== Postgres setup ==='
sudo -u postgres psql <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='flow182') THEN
    CREATE USER flow182 WITH PASSWORD 'admin123';
  END IF;
END \$\$;
SQL
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='flow182'" | grep -q 1; then
  sudo -u postgres createdb -O flow182 flow182
  echo "DB created"
else
  echo "DB exists"
fi

echo '=== Node ==='
if ! command -v node >/dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
node -v

echo '=== PM2 ==='
command -v pm2 >/dev/null || npm i -g pm2
pm2 -v
pm2 startup systemd -u root --hp /root || true

mkdir -p /var/log/flow182 /opt/root/avilaops/flow182 /opt/root/avilaops/flow182/releases /opt/root/avilaops/flow182/shared

echo '=== Done ==='
