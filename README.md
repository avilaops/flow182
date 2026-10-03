# Flow182

**Construtor de Landing Pages e Apps com IA**

Flow182 é uma plataforma de construção de landing pages e aplicações web alimentada por inteligência artificial. Permite criar projetos completos usando modelos de IA.

## 🚀 URL de Produção

- **Produção:** https://flow182.avilaops.com
- **Desenvolvimento:** http://localhost:3183

## ✨ Funcionalidades

- **Construtor de Apps:** Crie landing pages e aplicações web completas com assistência de IA
- **IA via Ollama:** Modelo único configurável por `OLLAMA_MODEL` (local ou Ollama Cloud)
- **Chat com IA:** Interface de chat conversacional para interação com modelos
- **Gerenciamento de Projetos:** Crie, edite e gerencie múltiplos projetos
- **Templates:** Use templates pré-definidos para acelerar o desenvolvimento
- **Histórico de Conversas:** Persistência de conversas no PostgreSQL
- **API Versionada:** Endpoints RESTful versionados em `/api/v1/`

## 🛠️ Stack Tecnológico

- **Frontend:** Next.js 14, React, TypeScript, TailwindCSS
- **Backend:** Next.js API Routes
- **Banco de Dados:** PostgreSQL
- **IA:** Ollama (modelo único; outros provedores opcionais via configuração)
- **Autenticação:** Sistema de sessões próprio

## 📋 Pré-requisitos

- Node.js 18+
- PostgreSQL
- Ollama (para modelos locais) ou API keys para provedores cloud

## 🔧 Configuração

### 1. Clone o repositório

```bash
git clone https://github.com/avilaops/flow182.git
cd flow182
```

### 2. Instale as dependências

```bash
npm install
```

### 3. Configure as variáveis de ambiente

Copie `.env.example` para `.env.local` e ajuste. Principais variáveis:

```env
# Database
DATABASE_URL=postgresql://postgres:changeit@localhost:5432/flow182

# Ollama (Local)
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=gemma3:4b
OLLAMA_API_KEY=

# Provedores Cloud - Opcional
# Configure as API keys dos provedores desejados

# Server
PORT=3183
```

### 4. Configure o banco de dados

```bash
# Aplique o schema em db/schema.sql no seu PostgreSQL
psql "$DATABASE_URL" -f db/schema.sql
```

### 5. Inicie o servidor de desenvolvimento

```bash
npm run dev
```

Acesse http://localhost:3183

## 📁 Estrutura do Projeto

```
flow182/
├── src/
│   ├── app/
│   │   ├── api/             # API routes (Next.js)
│   │   │   ├── ai/          # Chat, streaming, conversas, modelos, custos
│   │   │   ├── auth/        # Signup, signin, signout, GitHub OAuth, reset de senha
│   │   │   ├── build/       # Geração de apps
│   │   │   ├── projects/    # Gerenciamento de projetos
│   │   │   ├── onboarding/
│   │   │   └── v1/          # API versionada (ai, build, projects, health)
│   │   ├── app/             # Builder de apps
│   │   ├── chat/            # Interface de chat
│   │   └── dashboard/       # Dashboard
│   ├── core/ai/             # Lógica de IA
│   └── infra/               # Infraestrutura
├── db/                      # Schema do banco
├── ai-providers.example.json # Exemplo de configuração de providers (copie para ai-providers.json, não commitado)
└── .env.example             # Modelo de variáveis de ambiente
```

## 🔌 API Endpoints (principais)

### AI
- `GET /api/ai/chat` - Healthcheck
- `POST /api/ai/chat` - Enviar mensagem para IA
- `POST /api/ai/chat/stream` - Chat via Server-Sent Events
- `GET /api/models` - Modelo disponível
- `GET|POST /api/ai/conversations` - Listar / criar conversas
- `GET|DELETE /api/ai/conversations/:id` - Buscar / arquivar conversa

### API v1
- `GET|POST /api/v1/ai/chat` - Chat (formato envelopado v1)
- `POST /api/v1/build` - Gerar app a partir de descrição
- `GET|POST /api/v1/projects` - Listar / criar projetos
- `GET /api/v1/health` - Healthcheck

### Projects
- `GET|POST /api/projects` - Listar / criar projetos
- `GET|PATCH|DELETE /api/projects/:id` - Buscar / atualizar / deletar projeto
- `POST /api/projects/:id/rebuild` - Reconstruir app

### Auth
- `POST /api/auth/signup` - Cadastro
- `POST /api/auth/signin` - Login
- `POST /api/auth/signout` - Logout

## 🤖 Modelos de IA Suportados

O fluxo principal usa um único modelo servido via Ollama, definido em `OLLAMA_MODEL` (padrão `gemma3:4b`). Veja `.env.example` para as opções local e cloud.

## 📝 Scripts Disponíveis

```bash
npm run dev          # Inicia servidor de desenvolvimento
npm run build        # Build para produção
npm run start        # Inicia servidor de produção
npm run lint         # Executa linter
npm test             # Executa testes (vitest)
```

## 🚀 Deploy

O deploy é feito automaticamente para https://flow182.avilaops.com

## 📄 Licença

Proprietário - Avila Inc.

## 🤝 Suporte

Para suporte, abra uma issue no repositório ou entre em contato com a equipe Avila.
