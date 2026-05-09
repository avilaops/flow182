# 📚 Documentação Flow182 - Integração de IA

## 📁 Arquivos Disponíveis

# 📚 Documentação Flow182 - AI Platform

## 📁 Arquivos Disponíveis

### 🚀 Guias de Início Rápido

- **[AI-QUICKSTART.md](./AI-QUICKSTART.md)** - Setup de IA em 5 minutos
  - Como configurar Ollama, DeepSeek, Groq, Gemini
  - Exemplos práticos de uso
  - Debug e troubleshooting

- **[LANGCHAIN-IMPLEMENTATION-SUMMARY.md](./LANGCHAIN-IMPLEMENTATION-SUMMARY.md)** - Resumo LangChain + MCP + RAG
  - ✨ **NOVO** - Implementação completa
  - Visão geral de todos os componentes
  - Casos de uso e exemplos
  - Arquitetura e próximos passos

### 📖 Documentação Completa

- **[n8n-ai-setup.md](./n8n-ai-setup.md)** - Configuração Detalhada de IA
  - Todos os provedores disponíveis
  - Como obter API keys gratuitas
  - Configuração detalhada de cada provedor
  - Comparação de custos e performance

- **[LANGCHAIN-MCP-RAG.md](./LANGCHAIN-MCP-RAG.md)** - Guia Completo LangChain
  - ✨ **NOVO** - LangChain + MCP + RAG
  - Chains, Agents e Tools
  - RAG com embeddings semânticos
  - Integração com n8n
  - Exemplos práticos de código

### 🔧 Templates e Workflows

- **[n8n-workflow-ai-template.json](./n8n-workflow-ai-template.json)** - Template n8n Multi-IA
  - Workflow pronto para importar no n8n
  - Demonstra multi-provider com fallback
  - Inclui geração de texto e imagens

- **[n8n-workflow-langchain-agents.json](./n8n-workflow-langchain-agents.json)** - Template n8n Agents
  - ✨ **NOVO** - Workflow com LangChain Agents
  - 5 agents especializados (Code Review, Debug, RAG, Refactor, Docs)
  - Exemplos de chamadas HTTP
  - Formatação automática de output

### 🧪 Scripts de Teste

- **[../test-ai-apis.ps1](../test-ai-apis.ps1)** - Script automatizado
  - Testa todas as APIs de IA
  - Verifica provedores disponíveis
  - Valida rate limiting
  - Testa fallback automático

## 🎯 Sistemas Implementados

### 1. Multi-Provider AI (Básico)

- **Ollama** (local, gratuito)
- **DeepSeek** (API, $5 créditos)
- **Groq** (API, gratuito)
- **Gemini** (API, gratuito)
- **Stable Diffusion** (local, geração de imagens)

**APIs:**
- `POST /api/v1/ai/generate` - Geração de texto
- `POST /api/v1/ai/image` - Geração de imagens
- `GET /api/v1/ai/generate` - Status provedores

### 2. LangChain Integration (Avançado) ✨ NOVO

- **LangChain Models** - Wrapper para provedores
- **Chains** - Workflows pré-configurados
  - Conversational Chain (com memória)
  - RAG Chain (Q&A com contexto)
  - Code Generation Chain
  - Document Analysis Chain
  - Reasoning Chain

**APIs:**
- `POST /api/v1/ai/agent` - Executa agents
- `GET /api/v1/ai/agent` - Lista agents disponíveis

### 3. MCP (Model Context Protocol) ✨ NOVO

- **Tools** para LangChain Agents
- **Ações** estruturadas e idempotentes
- **Níveis de permissão:**
  - Safe (leitura apenas)
  - Full (criar/editar arquivos)
  - Advanced (executar comandos)

**Tools Disponíveis:**
- CreateFileTool
- ReadFileTool
- EditFileTool
- RunCommandTool
- SearchCodeTool

### 4. RAG (Retrieval Augmented Generation) ✨ NOVO

- **Semantic Search** - Embeddings HuggingFace
- **Hybrid Search** - Combina semântico + lexical
- **Auto-fallback** - Se semântico falhar
- **Indexação** - Arquivos de projeto
- **Vector Store** - In-memory (upgradeable para pgvector)

**Funcionalidades:**
- Busca por similaridade semântica
- Indexação automática de arquivos
- Cache de embeddings
- Modelo local gratuito

## 🤖 Agents Especializados ✨ NOVO

| Agent | Descrição | Tools |
|-------|-----------|-------|
| **General** | Versátil para tarefas gerais | read_file, search_code |
| **Code Review** | Analisa código e sugere melhorias | read_file, search_code |
| **Debug** | Encontra e corrige bugs | read_file, edit_file, search_code |
| **Refactor** | Refatora código com segurança | read_file, edit_file, search_code, run_command |
| **Documentation** | Gera e atualiza documentação | read_file, edit_file, create_file |
| **RAG** | Q&A com busca semântica | read_file, search_code + RAG search |

## 📡 APIs Disponíveis

### Geração de Texto

```http
POST http://localhost:3183/api/v1/ai/generate
Content-Type: application/json

{
  "prompt": "Seu prompt aqui",
  "provider": "auto|ollama|groq|gemini|deepseek",
  "temperature": 0.7,
  "maxTokens": 2048
}
```

**Response:**
```json
{
  "success": true,
  "result": "Texto gerado...",
  "provider": "Ollama",
  "tokensUsed": 487
}
```

### Geração de Imagens

```http
POST http://localhost:3183/api/v1/ai/image
Content-Type: application/json

{
  "prompt": "beautiful landscape, 4k",
  "width": 512,
  "height": 512,
  "steps": 20
}
```

**Response:**
```json
{
  "success": true,
  "image": "base64_string_here...",
  "metadata": {
    "prompt": "beautiful landscape, 4k",
    "width": 512,
    "height": 512,
    "generationTime": "8.45s"
  }
}
```

### Verificar Provedores

```http
GET http://localhost:3183/api/v1/ai/generate
```

**Response:**
```json
{
  "success": true,
  "providers": {
    "available": ["Ollama", "Groq"],
    "total": 2
  },
  "configuration": {
    "ollama": true,
    "groq": true,
    "gemini": false,
    "deepseek": false,
    "stableDiffusion": false
  }
}
```

## 🔧 Arquitetura

### Multi-Provider com Fallback Automático

```
Request → MultiAIOrchestrator
              ↓
         1. Ollama (local)
              ↓ (se falhar)
         2. Groq (API gratuita)
              ↓ (se falhar)
         3. Gemini (API gratuita)
              ↓ (se falhar)
         4. DeepSeek (API $5 créditos)
              ↓
         Response ou Error
```

### Integração n8n

```
n8n Workflow → HTTP Request Node → Flow182 API
                                        ↓
                                  Multi-Provider
                                        ↓
                                  AI Response
                                        ↓
                                  n8n Processing
```

## 📋 Setup Completo

### 1. Verificar Ollama

```powershell
# Status
curl http://127.0.0.1:11434/api/tags

# Modelo disponível
# llama3.2:1b (1.3GB)
```

### 2. Configurar .env.local

```env
# Ollama (local)
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2:1b

# APIs externas (opcional)
DEEPSEEK_API_KEY=sk-xxxxx
GROQ_API_KEY=gsk-xxxxx
GEMINI_API_KEY=AIzaSyxxxxx
ANTHROPIC_API_KEY=sk-ant-xxxxx

# Stable Diffusion (opcional)
STABLE_DIFFUSION_URL=http://localhost:7860
```

### 3. Testar APIs

```powershell
# Executar script de teste
.\test-ai-apis.ps1

# Ou testar manualmente
curl http://localhost:3183/api/v1/ai/generate -Method POST `
  -Body '{"prompt":"Hello","provider":"auto"}' `
  -ContentType "application/json"
```

### 4. Importar Workflow n8n

1. Abrir n8n: http://localhost:5678
2. Import from File → `n8n-workflow-ai-template.json`
3. Executar workflow

## 🔒 Rate Limiting

- **Texto:** 30 requests/minuto por IP
- **Imagem:** 5 requests/minuto por IP (geração é lenta)

## 🐛 Troubleshooting

### "Todos os provedores de IA falharam"

- Verificar se Ollama está rodando: `curl http://127.0.0.1:11434`
- Verificar API keys no `.env.local`
- Ver logs do Flow182: `npm run dev`

### "Stable Diffusion is not running"

```powershell
cd ..\stable-diffusion
.\webui-user.bat
# Aguardar até: "Running on local URL: http://127.0.0.1:7860"
```

### Rate limit atingido

- Aguardar 1 minuto
- Ou implementar queue no n8n

## 📚 Recursos Adicionais

- [DeepSeek Platform](https://platform.deepseek.com)
- [Groq Console](https://console.groq.com)
- [Google AI Studio](https://aistudio.google.com/apikey)
- [Anthropic Console](https://console.anthropic.com)

## 🎯 Próximos Passos

1. ✅ Testar com `.\test-ai-apis.ps1`
2. ⏳ Obter API keys gratuitas
3. ⏳ Configurar provedores no `.env.local`
4. ⏳ Importar workflow n8n
5. ⏳ Criar workflows customizados

---

**Atualizado:** 09/05/2026  
**Versão:** 1.0.0  
**Status:** ✅ Pronto para produção
