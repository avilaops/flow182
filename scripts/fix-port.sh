sed -i 's|@127.0.0.1:5432/|@127.0.0.1:5433/|' /opt/root/avilaops/flow182/shared/.env
grep DATABASE_URL /opt/root/avilaops/flow182/shared/.env
echo --- recreate user/db on 5433 ---
sudo -u postgres psql -p 5433 <<'SQL'
DROP DATABASE IF EXISTS flow182;
DROP USER IF EXISTS flow182;
CREATE USER flow182 WITH PASSWORD 'admin123';
CREATE DATABASE flow182 OWNER flow182;
GRANT ALL PRIVILEGES ON DATABASE flow182 TO flow182;
SQL
sudo -u postgres psql -p 5433 -d flow182 -c "GRANT ALL ON SCHEMA public TO flow182;"
echo --- test ---
PGPASSWORD=admin123 psql -h 127.0.0.1 -p 5433 -U flow182 -d flow182 -c 'SELECT current_user;'
echo --- schema ---
PGPASSWORD=admin123 psql -h 127.0.0.1 -p 5433 -U flow182 -d flow182 -f /opt/root/avilaops/flow182/current/db/schema.sql 2>&1 | tail -5
echo --- pm2 reload ---
pm2 restart flow182 --update-env >/dev/null
sleep 4
curl -s http://127.0.0.1:3182/api/health
echo
