#!/bin/bash
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
/usr/bin/sudo -u postgres /usr/bin/psql <<SQL
DROP DATABASE IF EXISTS flow182;
DROP USER IF EXISTS flow182;
CREATE USER flow182 WITH PASSWORD 'admin123';
CREATE DATABASE flow182 OWNER flow182;
GRANT ALL PRIVILEGES ON DATABASE flow182 TO flow182;
SQL
/usr/bin/sudo -u postgres /usr/bin/psql -d flow182 -c "GRANT ALL ON SCHEMA public TO flow182;"
echo --- test ---
PGPASSWORD=admin123 psql -h 127.0.0.1 -U flow182 -d flow182 -c "SELECT current_user;"
echo --- schema ---
PGPASSWORD=admin123 psql -h 127.0.0.1 -U flow182 -d flow182 -f /opt/root/avilaops/flow182/current/db/schema.sql 2>&1 | tail -5
echo --- restart ---
pm2 restart flow182 --update-env >/dev/null
sleep 4
curl -s http://127.0.0.1:3182/api/health
echo
