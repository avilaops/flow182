# GitHub Secrets - Configuração de Deploy

> **Ação necessária:** Configure os secrets abaixo em https://github.com/avilainc/flow182/settings/secrets/actions

## Secrets Obrigatórios

### SSH & Servidor
```
SSH_HOST = 178.104.195.66
SSH_USER = root
SSH_PRIVATE_KEY = (chave privada em C:\Users\Administrador\.ssh\hetzner_new)
```

### Database
```
DATABASE_URL = postgresql://flow182:flow182_dev@127.0.0.1:5433/flow182
PG_SUPERPASSWORD = (senha do postgres no servidor - verificar com DBA)
```

### Auth & Security
```
JWT_SECRET = 3234133132811341620662222225321933514241
ENCRYPTION_KEY = (gerar: openssl rand -base64 32)
```

### AI APIs
```
OLLAMA_API_KEY = 854f5a6e6f3f4fe693f6b7c2449679dd.6JABhX0XzYhhRbIBwyUyH3Xz
GROQ_API_KEY = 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 (opcional - fallback se Ollama falhar)
```

### GitHub OAuth
```
GH_OAUTH_CLIENT_ID = Ov23ligNjTKyA7pA8ymg
GH_OAUTH_CLIENT_SECRET = 448c8d6f09d4fa26ddf4ee29bc1dd1e9451e9afe
GH_WEBHOOK_SECRET = (gerar: openssl rand -hex 32)
```

### Stripe
```
STRIPE_SECRET_KEY = sk_live_51T22y8BNVdEiZzmN...
STRIPE_WEBHOOK_SECRET = (do painel Stripe em Developers > Webhooks)
STRIPE_PRICE_PRO = (do painel Stripe em Products > Pricing)
STRIPE_PRICE_BUSINESS = (do painel Stripe em Products > Pricing)
```

### Cloudflare
```
CLOUDFLARE_API_TOKEN = cfut_RY7DCCxhUd8cwcnxymt5l7vJdOgkirs4YemXyj6bae66725e
CLOUDFLARE_ZONE_ID = 448d2ce1f796fa08b9374a7a1ac03507
```

## Variáveis (GitHub Variables - não secrets)

Configure em https://github.com/avilainc/flow182/settings/variables/actions

```
OLLAMA_BASE_URL = https://ollama.com
OLLAMA_MODEL = gemma4:31b-cloud
FLOW182_ADMIN_EMAILS = nicolas@avilaops.com
AI_FALLBACK_PROVIDERS = groq (opcional - ativa fallback automático se Ollama falhar)
```

**Nota sobre AI_FALLBACK_PROVIDERS:**
- Vazio = sem fallback (Ollama falha → sistema falha)
- `groq` = usa GROQ como backup (recomendado para produção)
- `groq,openai` = tenta GROQ, depois OpenAI (se ambos configurados)


## Como Adicionar um Secret

1. Vá para https://github.com/avilainc/flow182/settings/secrets/actions
2. Clique em "New repository secret"
3. Cole o nome exato (ex: `SSH_HOST`)
4. Cole o valor correspondente
5. Clique em "Add secret"

## Validação

Após configurar todos os secrets, faça um push e verifique se o deploy funciona:

```bash
git push origin main
gh run watch
```

## Troubleshooting

- **Permission denied (SSH):** Verifique se `SSH_PRIVATE_KEY` contém a chave completa incluindo `-----BEGIN` e `-----END`
- **Database connection failed:** Confirme `DATABASE_URL` e `PG_SUPERPASSWORD`
- **Secrets não aparecem:** Tokens pessoais não têm acesso; use a interface web do GitHub
