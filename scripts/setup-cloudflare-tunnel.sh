#!/usr/bin/env bash
#
# Setup Cloudflare Tunnel para Flow182
# Uso: ./scripts/setup-cloudflare-tunnel.sh
#
# Pré-requisitos:
# 1. cloudflared instalado: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/
# 2. Login no Cloudflare: cloudflared tunnel login
# 3. Domínio avilaops.com configurado no Cloudflare
#

set -e

TUNNEL_NAME="flow182"
HOSTNAME="flow182.avilaops.com"
SERVICE="http://localhost:3182"
CONFIG_DIR="/opt/avilaops/flow182/shared"
TUNNEL_CONFIG="$CONFIG_DIR/tunnel-config.yml"

echo "🔧 Configurando Cloudflare Tunnel para $HOSTNAME"

# 1. Verificar se cloudflared está instalado
if ! command -v cloudflared &> /dev/null; then
    echo "❌ cloudflared não encontrado. Instalando..."
    
    # Detectar sistema operacional
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux (Ubuntu/Debian)
        wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
        sudo dpkg -i cloudflared-linux-amd64.deb
        rm cloudflared-linux-amd64.deb
    else
        echo "❌ Sistema operacional não suportado. Instale manualmente:"
        echo "   https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/"
        exit 1
    fi
fi

echo "✅ cloudflared instalado: $(cloudflared --version)"

# 2. Login no Cloudflare (se ainda não estiver logado)
if [ ! -f ~/.cloudflared/cert.pem ]; then
    echo "🔐 Fazendo login no Cloudflare..."
    echo "   Uma janela do navegador será aberta. Faça login e autorize."
    cloudflared tunnel login
else
    echo "✅ Já logado no Cloudflare"
fi

# 3. Criar tunnel (se não existir)
if cloudflared tunnel list | grep -q "$TUNNEL_NAME"; then
    echo "✅ Tunnel '$TUNNEL_NAME' já existe"
    TUNNEL_ID=$(cloudflared tunnel list | grep "$TUNNEL_NAME" | awk '{print $1}')
else
    echo "🔧 Criando tunnel '$TUNNEL_NAME'..."
    cloudflared tunnel create "$TUNNEL_NAME"
    TUNNEL_ID=$(cloudflared tunnel list | grep "$TUNNEL_NAME" | awk '{print $1}')
fi

echo "📝 Tunnel ID: $TUNNEL_ID"

# 4. Criar arquivo de configuração
mkdir -p "$CONFIG_DIR"
cat > "$TUNNEL_CONFIG" <<EOF
tunnel: $TUNNEL_ID
credentials-file: /root/.cloudflared/$TUNNEL_ID.json

ingress:
  - hostname: $HOSTNAME
    service: $SERVICE
    originRequest:
      noTLSVerify: false
      connectTimeout: 30s
      
  # Catch-all rule (obrigatório)
  - service: http_status:404
EOF

echo "✅ Configuração criada: $TUNNEL_CONFIG"

# 5. Configurar rota DNS no Cloudflare
echo "🌐 Configurando DNS: $HOSTNAME -> $TUNNEL_NAME"
cloudflared tunnel route dns "$TUNNEL_NAME" "$HOSTNAME"

# 6. Criar systemd service
SYSTEMD_SERVICE="/etc/systemd/system/cloudflared-flow182.service"
sudo tee "$SYSTEMD_SERVICE" > /dev/null <<EOF
[Unit]
Description=Cloudflare Tunnel - Flow182
After=network.target

[Service]
Type=simple
User=root
ExecStart=/usr/bin/cloudflared tunnel --config $TUNNEL_CONFIG run
Restart=on-failure
RestartSec=5s

[Install]
WantedBy=multi-user.target
EOF

echo "✅ Systemd service criado: $SYSTEMD_SERVICE"

# 7. Habilitar e iniciar service
sudo systemctl daemon-reload
sudo systemctl enable cloudflared-flow182
sudo systemctl restart cloudflared-flow182

echo ""
echo "✅ Cloudflare Tunnel configurado com sucesso!"
echo ""
echo "📊 Status:"
sudo systemctl status cloudflared-flow182 --no-pager
echo ""
echo "🔍 Verificar logs:"
echo "   sudo journalctl -u cloudflared-flow182 -f"
echo ""
echo "🌐 Testar acesso:"
echo "   https://$HOSTNAME"
echo ""
echo "📋 Comandos úteis:"
echo "   cloudflared tunnel list"
echo "   cloudflared tunnel info $TUNNEL_NAME"
echo "   sudo systemctl restart cloudflared-flow182"
echo ""
