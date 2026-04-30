#!/bin/bash
set -e
WEBHOOK=$(openssl rand -hex 32)
ENCKEY=$(openssl rand -hex 32)
ENV=/opt/root/avilaops/flow182/shared/.env
cp "$ENV" "$ENV.bak.$(date +%s)"
grep -v -E '^(GITHUB_WEBHOOK_SECRET|ENCRYPTION_KEY|GITHUB_CLIENT_ID|GITHUB_CLIENT_SECRET)=' "$ENV" > /tmp/.env.new
printf 'GITHUB_WEBHOOK_SECRET=%s\n' "$WEBHOOK" >> /tmp/.env.new
printf 'ENCRYPTION_KEY=%s\n'        "$ENCKEY"  >> /tmp/.env.new
mv /tmp/.env.new "$ENV"
chmod 600 "$ENV"
echo "GITHUB_WEBHOOK_SECRET=$WEBHOOK"
echo "ENCRYPTION_KEY=$ENCKEY"
echo "--- env keys ---"
grep -E '^[A-Z]' "$ENV" | sed 's/=.*/=set/'
echo "--- restarting pm2 ---"
pm2 restart flow182 --update-env
sleep 2
curl -s -o /dev/null -w 'app=%{http_code}\n' http://127.0.0.1:3182/
