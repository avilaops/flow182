# Flow182

**Construtor de Landing Pages e Apps com IA**

Flow182 é uma plataforma de construção de landing pages e aplicações web alimentada por inteligência artificial. Permite criar projetos completos usando modelos de IA como Gemma, Groq e DeepSeek.

## 🚀 URL de Produção

- **Produção:** https://flow182.avilaops.com
- **Desenvolvimento:** http://localhost:3183

## ✨ Funcionalidades

- **Construtor de Apps:** Crie landing pages e aplicações web completas com assistência de IA
- **Múltiplos Modelos de IA:** Suporte para Ollama (local), Groq (cloud) e DeepSeek (cloud)
- **Chat com IA:** Interface de chat conversacional para interação com modelos
- **Gerenciamento de Projetos:** Crie, edite e gerencie múltiplos projetos
- **Templates:** Use templates pré-definidos para acelerar o desenvolvimento
- **Histórico de Conversas:** Persistência de conversas no PostgreSQL
- **API Versionada:** Endpoints RESTful versionados em `/api/v1/`

## 🛠️ Stack Tecnológico

- **Frontend:** Next.js 14, React, TypeScript, TailwindCSS
- **Backend:** Next.js API Routes
- **Banco de Dados:** PostgreSQL
- **IA:** Ollama, Groq, DeepSeek
- **Autenticação:** Sistema de sessões próprio

## 📋 Pré-requisitos

- Node.js 18+
- PostgreSQL
- Ollama (para modelos locais) ou API keys para Groq/DeepSeek

## 🔧 Configuração

### 1. Clone o repositório

```bash
git clone https://github.com/avilainc/flow182.git
cd flow182
```

### 2. Instale as dependências

```bash
npm install
```

### 3. Configure as variáveis de ambiente

Crie um arquivo `.env.local` com as seguintes variáveis:

```env
# Database
DATABASE_URL=postgresql://postgres:changeit@localhost:5432/flow182

# Ollama (Local)
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=gemma4
OLLAMA_API_KEY=

# Groq (Cloud) - Opcional
GROQ_API_KEY=your_groq_api_key

# DeepSeek (Cloud) - Opcional
DEEPSEEK_API_KEY=your_deepseek_api_key

# Server
PORT=3183
```

### 4. Configure o banco de dados

```bash
# Execute as migrações (se disponíveis)
npm run db:migrate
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
│   │   ├── api/
│   │   │   └── v1/          # API versionada
│   │   │       ├── ai/      # Endpoints de IA
│   │   │       ├── auth/    # Autenticação
│   │   │       ├── build/   # Build de apps
│   │   │       ├── projects/ # Gerenciamento de projetos
│   │   │       └── onboarding/
│   │   ├── app/             # Builder de apps
│   │   ├── chat/            # Interface de chat
│   │   └── dashboard/       # Dashboard
│   ├── core/
│   │   └── ai/              # Lógica de IA
│   └── infra/               # Infraestrutura
├── db/                       # Schema do banco
├── ai-providers.json        # Configuração de providers de IA
├── .env                      # Variáveis de ambiente (não commitar)
└── .env.local               # Variáveis locais (não commitar)
```

## 🔌 API Endpoints

### AI Chat
- `GET /api/v1/ai/chat` - Healthcheck
- `POST /api/v1/ai/chat` - Enviar mensagem para IA
- `GET /api/v1/ai/models` - Listar modelos disponíveis
- `GET /api/v1/ai/conversations` - Listar conversas
- `POST /api/v1/ai/conversations` - Criar conversa
- `GET /api/v1/ai/conversations/:id` - Buscar conversa
- `DELETE /api/v1/ai/conversations/:id` - Deletar conversa

### Projects
- `GET /api/v1/projects` - Listar projetos
- `POST /api/v1/projects` - Criar projeto
- `GET /api/v1/projects/:id` - Buscar projeto
- `PATCH /api/v1/projects/:id` - Atualizar projeto
- `DELETE /api/v1/projects/:id` - Deletar projeto
- `POST /api/v1/projects/:id/rebuild` - Reconstruir app

### Build
- `POST /api/v1/build` - Gerar app a partir de descrição

### Auth
- `POST /api/v1/auth/signup` - Cadastro
- `POST /api/v1/auth/signin` - Login
- `POST /api/v1/auth/signout` - Logout

## 🤖 Modelos de IA Suportados

### Ollama (Local)
- gemma4
- llama3.2
- mistral

### Groq (Cloud)
- llama-3.1-8b-instant
- llama-3.3-70b-versatile
- mixtral-8x7b-32768

### DeepSeek (Cloud)
- deepseek-chat
- deepseek-coder

## 📝 Scripts Disponíveis

```bash
npm run dev          # Inicia servidor de desenvolvimento
npm run build        # Build para produção
npm run start        # Inicia servidor de produção
npm run lint         # Executa linter
```

## 🚀 Deploy

O deploy é feito automaticamente para https://flow182.avilaops.com

## 📄 Licença

Proprietário - Avila Inc.

## 🤝 Suporte

Para suporte, abra uma issue no repositório ou entre em contato com a equipe Avila.
