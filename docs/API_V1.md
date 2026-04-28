# API v1 - Documentação

## Visão Geral

A API v1 do Flow182 fornece endpoints versionados para garantir compatibilidade e evolução controlada.

### Formato de Resposta Padrão

Todas as respostas seguem o formato:

**Sucesso:**
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "version": "v1",
    "timestamp": "2026-04-28T20:00:00.000Z"
  }
}
```

**Erro:**
```json
{
  "success": false,
  "error": "error_code",
  "message": "Human readable error message",
  "meta": {
    "version": "v1",
    "timestamp": "2026-04-28T20:00:00.000Z"
  }
}
```

---

## Endpoints

### Health

#### `GET /api/v1/health`

Healthcheck da API. Retorna status do serviço e database.

**Resposta:**
```json
{
  "status": "ok",
  "service": "flow182",
  "version": "v1",
  "timestamp": "2026-04-28T20:00:00.000Z",
  "database": {
    "status": "ok",
    "latencyMs": 12
  }
}
```

---

### Projects

#### `GET /api/v1/projects`

Lista projetos do usuário autenticado.

**Query Parameters:**
- `limit` (opcional): Máximo de resultados (default: 50, max: 100)
- `offset` (opcional): Offset para paginação (default: 0)
- `status` (opcional): Filtrar por status (draft, published, archived)

**Headers:**
- `Cookie: session=...` (autenticação obrigatória)

**Resposta:**
```json
{
  "success": true,
  "data": {
    "projects": [...],
    "total": 42,
    "limit": 50,
    "offset": 0
  },
  "meta": {
    "version": "v1",
    "timestamp": "2026-04-28T20:00:00.000Z"
  }
}
```

**Erros:**
- `401` - Não autenticado

#### `POST /api/v1/projects`

Cria um novo projeto.

**Body:**
```json
{
  "name": "Meu App",
  "description": "Descrição opcional"
}
```

**Rate Limit:** 20 projetos/hora por usuário

**Resposta:**
```json
{
  "success": true,
  "data": {
    "project": {
      "id": 123,
      "name": "Meu App",
      "slug": "meu-app",
      "status": "draft",
      ...
    }
  },
  "meta": {
    "version": "v1",
    "timestamp": "2026-04-28T20:00:00.000Z"
  }
}
```

**Erros:**
- `401` - Não autenticado
- `429` - Rate limit excedido

---

### AI Chat

#### `GET /api/v1/ai/chat`

Healthcheck da API de chat. Mostra configuração atual.

**Resposta:**
```json
{
  "success": true,
  "data": {
    "provider": "ollama",
    "model": "gemma4:31b-cloud",
    "fallback": "",
    "hasGroq": true
  },
  "meta": {
    "version": "v1",
    "timestamp": "2026-04-28T20:00:00.000Z"
  }
}
```

#### `POST /api/v1/ai/chat`

Chat com IA usando pipeline completo (RAG + context + orchestration).

**Headers:**
- `Cookie: session=...` OU `Authorization: Bearer <api_key>`

**Body (single-shot):**
```json
{
  "query": "Como funciona o Flow182?",
  "app": "flow182",
  "mode": "assistant"
}
```

**Body (multi-turn):**
```json
{
  "messages": [
    { "role": "user", "content": "Oi" },
    { "role": "assistant", "content": "Olá!" },
    { "role": "user", "content": "Como você está?" }
  ],
  "app": "flow182"
}
```

**Rate Limit:**
- 60 req/min com API key
- 20 req/min com session

**Resposta:**
```json
{
  "success": true,
  "data": {
    "content": "O Flow182 é uma plataforma SaaS...",
    "provider": "ollama",
    "model": "gemma4:31b-cloud",
    "tokens": 1234,
    "latencyMs": 2500,
    "ragHits": 3,
    "tools": ["search", "context"],
    "scopes": ["general"],
    "attempts": 1
  },
  "meta": {
    "version": "v1",
    "timestamp": "2026-04-28T20:00:00.000Z"
  }
}
```

**Erros:**
- `400` - Body inválido
- `401` - Não autenticado
- `429` - Rate limit excedido
- `500` - Erro interno

---

### Build

#### `POST /api/v1/build`

Constrói um app do zero usando o orchestrator.

**Headers:**
- `Cookie: session=...` (autenticação obrigatória)

**Body:**
```json
{
  "query": "Criar uma landing page para SaaS de IA",
  "template": "landing",
  "userId": 123,
  "projectId": 456
}
```

**Rate Limit:** 10/hora por usuário

**Resposta:**
```json
{
  "success": true,
  "data": {
    "html": "<!DOCTYPE html>...",
    "project": { "id": 456, ... },
    "tokens": 5678,
    "latencyMs": 12000
  },
  "meta": {
    "version": "v1",
    "timestamp": "2026-04-28T20:00:00.000Z"
  }
}
```

**Erros:**
- `400` - Body inválido
- `401` - Não autenticado
- `429` - Rate limit excedido
- `500` - Falha no build

---

## Rate Limits

| Endpoint | Limite | Janela |
|----------|--------|--------|
| `/v1/projects` POST | 20 | 1 hora |
| `/v1/ai/chat` POST (session) | 20 | 1 minuto |
| `/v1/ai/chat` POST (API key) | 60 | 1 minuto |
| `/v1/build` POST | 10 | 1 hora |

Quando rate limit é excedido:
```json
{
  "success": false,
  "error": "rate_limited",
  "message": "Too many requests",
  "retryAfter": 3600,
  "capacity": 20
}
```

---

## Autenticação

Dois métodos suportados:

### 1. Session Cookie (web apps)
```
Cookie: session=<jwt_token>
```

### 2. API Key (integrações)
```
Authorization: Bearer <api_key>
```

---

## Códigos de Status

| Código | Significado |
|--------|-------------|
| 200 | Sucesso |
| 201 | Criado com sucesso |
| 400 | Request inválido |
| 401 | Não autenticado |
| 403 | Sem permissão |
| 404 | Não encontrado |
| 429 | Rate limit excedido |
| 500 | Erro interno |
| 503 | Serviço indisponível |

---

## Versionamento

- **v1** (atual): Versão inicial estável
- Futuras versões: `/api/v2/`, `/api/v3/`, etc.
- Versões antigas mantidas por 12 meses após nova versão
- Breaking changes sempre resultam em nova versão

---

## Migrando de `/api/*` para `/api/v1/*`

A API sem versão (`/api/*`) continua funcionando mas será descontinuada em 6 meses.

**Mudanças principais:**

1. **Formato de resposta:**
   - Antes: `{ error: "..." }` ou `{ projects: [...] }`
   - Agora: `{ success: true/false, data: {...}, meta: {...} }`

2. **Timestamps:**
   - Todas respostas incluem `meta.timestamp`

3. **Paginação:**
   - `/v1/projects` retorna `total`, `limit`, `offset`

4. **Consistência:**
   - Todos endpoints seguem mesmo formato
   - Códigos de erro padronizados
