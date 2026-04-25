sudo -u postgres psql -v ON_ERROR_STOP=1 <<'SQL'
ALTER USER flow182 PASSWORD 'admin123';
SQL
echo --- conn admin123 ---
export PGPASSWORD='admin123'
psql -h 127.0.0.1 -U flow182 -d flow182 -c "SELECT current_user;"
unset PGPASSWORD
echo --- try simple password ---
sudo -u postgres psql -c "ALTER USER flow182 PASSWORD 'simple';"
PGPASSWORD='simple' psql -h 127.0.0.1 -U flow182 -d flow182 -c "SELECT 1;"
