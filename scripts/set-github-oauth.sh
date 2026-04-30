#!/usr/bin/env bash
# Sets GitHub OAuth credentials on /opt/root/avilaops/flow182/shared/.env and reloads pm2.
set -euo pipefail
ENV_FILE=/opt/root/avilaops/flow182/shared/.env
TS=$(date +%s)

if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: $ENV_FILE not found" >&2
  exit 1
fi

cp -a "$ENV_FILE" "$ENV_FILE.bak.$TS"

upsert() {
  local key="$1"; local val="$2"
  if grep -qE "^${key}=" "$ENV_FILE"; then
    sed -i "s|^${key}=.*|${key}=${val}|" "$ENV_FILE"
  else
    echo "${key}=${val}" >> "$ENV_FILE"
  fi
}

upsert GITHUB_CLIENT_ID "$1"
upsert GITHUB_CLIENT_SECRET "$2"

echo "Updated entries:"
grep -E '^(GITHUB_CLIENT_ID|GITHUB_CLIENT_SECRET|GITHUB_WEBHOOK_SECRET|ENCRYPTION_KEY)=' "$ENV_FILE" | sed 's/=.*/=<hidden>/'

cd /opt/root/avilaops/flow182/current
pm2 reload flow182 --update-env
pm2 status flow182 --no-color | tail -5
