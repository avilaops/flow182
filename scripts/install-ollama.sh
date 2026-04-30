#!/usr/bin/env bash
# Instala/atualiza Ollama no servidor Flow182 para suportar o modelo único
# configurado em OLLAMA_MODEL (cloud ou local). Idempotente.
#
# Uso (no servidor, como root):
#   curl -fsSL https://flow182.avilaops.com/install-ollama.sh | bash
# Ou via SSH:
#   scp scripts/install-ollama.sh root@host:/tmp/ && ssh root@host bash /tmp/install-ollama.sh

set -euo pipefail

ENV_FILE=/opt/root/avilaops/flow182/shared/.env

# 1) Instala Ollama (idempotente)
if ! command -v ollama >/dev/null 2>&1; then
  echo "==> Instalando Ollama..."
  curl -fsSL https://ollama.com/install.sh | sh
else
  echo "==> Ollama já instalado: $(ollama --version 2>/dev/null || true)"
fi

# 2) Garante systemd habilitado
if command -v systemctl >/dev/null 2>&1; then
  systemctl enable --now ollama || true
fi

# 3) Lê OLLAMA_MODEL/OLLAMA_API_KEY do .env do app
if [ ! -f "$ENV_FILE" ]; then
  echo "ERRO: $ENV_FILE não encontrado. Faça deploy do app primeiro." >&2
  exit 1
fi

OLLAMA_MODEL=$(grep -E '^OLLAMA_MODEL=' "$ENV_FILE" | head -1 | cut -d= -f2- || true)
OLLAMA_API_KEY=$(grep -E '^OLLAMA_API_KEY=' "$ENV_FILE" | head -1 | cut -d= -f2- || true)

OLLAMA_MODEL=${OLLAMA_MODEL:-gemma3:4b}
echo "==> Modelo configurado: $OLLAMA_MODEL"

# 4) Cloud login se for modelo *-cloud
if [[ "$OLLAMA_MODEL" == *-cloud ]]; then
  if [ -z "$OLLAMA_API_KEY" ]; then
    echo "ERRO: modelo cloud requer OLLAMA_API_KEY no .env" >&2
    exit 1
  fi
  # O daemon do ollama lê OLLAMA_API_KEY automaticamente para chamadas cloud,
  # mas algumas versões usam ~/.ollama/auth. Garantimos via systemd override:
  mkdir -p /etc/systemd/system/ollama.service.d
  cat > /etc/systemd/system/ollama.service.d/override.conf <<EOF
[Service]
Environment="OLLAMA_API_KEY=$OLLAMA_API_KEY"
Environment="OLLAMA_HOST=0.0.0.0:11434"
EOF
  systemctl daemon-reload
  systemctl restart ollama
  echo "==> Ollama daemon reiniciado com OLLAMA_API_KEY"

  # Cloud models não precisam de pull — são proxy. Mas registramos no client:
  ollama pull "$OLLAMA_MODEL" || echo "(pull do cloud model é opcional/no-op)"
else
  echo "==> Baixando modelo local: $OLLAMA_MODEL"
  ollama pull "$OLLAMA_MODEL"
fi

# 5) Smoke test
echo "==> Smoke test (chat completion)..."
curl -sS -X POST http://127.0.0.1:11434/v1/chat/completions \
  -H "Content-Type: application/json" \
  ${OLLAMA_API_KEY:+-H "Authorization: Bearer $OLLAMA_API_KEY"} \
  -d "{\"model\":\"$OLLAMA_MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"diga oi\"}],\"max_tokens\":20}" \
  | head -c 500
echo ""

# 6) Reload do app para pegar envs atualizadas
if command -v pm2 >/dev/null 2>&1; then
  pm2 reload flow182 --update-env || true
  pm2 status flow182 --no-color | tail -5 || true
fi

echo ""
echo "==> ✅ Ollama configurado para Flow182 ($OLLAMA_MODEL)"
