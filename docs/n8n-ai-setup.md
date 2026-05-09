# Configuração de IA no n8n Workflow

## 🎯 Opções de IA Disponíveis

### 1. **Ollama** (Local - RECOMENDADO) ✅

**Status:** Rodando em `http://127.0.0.1:11434`  
**Modelos instalados:** `llama3.2:1b` (1.3GB)  
**Custo:** Gratuito (local)

#### Como configurar no n8n:
1. Adicionar node **"Ollama"** ou **"Ollama Chat Model"**
2. Base URL: `http://127.0.0.1:11434`
3. Model: `llama3.2:1b`
4. Não requer API key

**Vantagens:**
- 100% gratuito
- Sem limite de requests
- Dados permanecem locais
- Baixa latência

---

### 2. **DeepSeek** (API - Gratuita com limites)

**Site:** https://platform.deepseek.com  
**Plano gratuito:** $5 em créditos iniciais  
**Modelos:** `deepseek-chat`, `deepseek-coder`

#### Como obter API Key:
1. Criar conta em https://platform.deepseek.com
2. Acessar "API Keys" no dashboard
3. Criar nova API key
4. Copiar e guardar a key

#### Como configurar no n8n:
1. Adicionar node **"DeepSeek Chat Model"**
2. Clicar em "Set up credential"
3. Colar API Key
4. Salvar
5. Selecionar modelo: `deepseek-chat` ou `deepseek-coder`

**Vantagens:**
- Excelente para código (deepseek-coder)
- Boa relação custo/benefício
- API compatível com OpenAI

---

### 3. **Grok** (via Groq Cloud - API Gratuita)

**Site:** https://console.groq.com  
**Plano gratuito:** Generoso (rate limits por minuto)  
**Modelos:** `llama-3.3-70b`, `mixtral-8x7b`, `gemma-7b`

#### Como obter API Key:
1. Criar conta em https://console.groq.com
2. Acessar "API Keys"
3. Criar nova key
4. Copiar

#### Como configurar no n8n:
1. Adicionar node **"HTTP Request"** para Groq API
2. Método: POST
3. URL: `https://api.groq.com/openai/v1/chat/completions`
4. Headers:
   - `Authorization: Bearer YOUR_API_KEY`
   - `Content-Type: application/json`
5. Body:
```json
{
  "model": "llama-3.3-70b-versatile",
  "messages": [{"role": "user", "content": "{{ $json.query }}"}]
}
```

**Vantagens:**
- Extremamente rápido
- Modelos potentes gratuitos
- Alta taxa de requests

---

### 4. **Google Gemini** (API Gratuita)

**Site:** https://aistudio.google.com/apikey  
**Plano gratuito:** 60 requests/minuto  
**Modelos:** `gemini-1.5-flash`, `gemini-1.5-pro`

#### Como obter API Key:
1. Acessar https://aistudio.google.com/apikey
2. Criar API key
3. Copiar

#### Como configurar no n8n:
1. Adicionar node **"Google Gemini"**
2. Configurar credencial com API Key
3. Selecionar modelo: `gemini-1.5-flash` (recomendado para velocidade)

**Vantagens:**
- Gratuito permanente
- Suporta visão (imagens)
- Grande contexto (1M tokens em alguns modelos)

---

### 5. **Anthropic Claude** (API - $5 crédito inicial)

**Site:** https://console.anthropic.com  
**Plano:** $5 em créditos gratuitos  
**Modelos:** `claude-3-5-sonnet`, `claude-3-haiku`

#### Como obter API Key:
1. Criar conta em https://console.anthropic.com
2. Acessar "API Keys"
3. Criar nova key

#### Como configurar no n8n:
1. Adicionar node **"Anthropic"**
2. Configurar credencial com API Key
3. Selecionar modelo

**Vantagens:**
- Excelente qualidade de resposta
- Ótimo para tarefas complexas
- Boa documentação

---

### 6. **Stable Diffusion** (Local - Geração de Imagens)

**Status:** Instalado em `d:\AvilaOps\opt\avilaops\apps\unified\stable-diffusion`  
**Tipo:** WebUI (interface web)  
**Custo:** Gratuito (local)

#### Como iniciar:
```powershell
cd d:\AvilaOps\opt\avilaops\apps\unified\stable-diffusion
.\webui-user.bat
```

Acessa em: `http://localhost:7860`

#### Como configurar no n8n:
1. Iniciar Stable Diffusion WebUI
2. Adicionar node **"HTTP Request"**
3. URL: `http://localhost:7860/sdapi/v1/txt2img`
4. Método: POST
5. Body:
```json
{
  "prompt": "{{ $json.prompt }}",
  "steps": 20,
  "width": 512,
  "height": 512
}
```

**Vantagens:**
- 100% gratuito e local
- Geração de imagens ilimitada
- Customizável (modelos, LoRAs, etc.)

---

## 🔥 Configuração Recomendada (Multi-IA)

### Workflow Flow182 → Harness com IA:

```
1. Manual Trigger
   ↓
2. Ollama Chat Model (código/análise técnica)
   ↓
3. HTTP Request → Groq API (processamento rápido)
   ↓
4. Google Gemini (revisão/validação)
   ↓
5. HTTP Request → Flow182 Deploy API
   ↓
6. Webhook → Harness
```

### Workflow Geração de Imagens:

```
1. Webhook Trigger (recebe prompt)
   ↓
2. Ollama (gera prompt melhorado)
   ↓
3. HTTP Request → Stable Diffusion (gera imagem)
   ↓
4. Armazenar resultado
```

---

## ⚙️ Variáveis de Ambiente

Adicione ao `.env` do Flow182:

```env
# n8n AI Providers
DEEPSEEK_API_KEY=sk-xxx
GROQ_API_KEY=gsk-xxx
GEMINI_API_KEY=xxx
ANTHROPIC_API_KEY=sk-ant-xxx

# Local Services
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2:1b
STABLE_DIFFUSION_URL=http://localhost:7860
```

---

## 📊 Comparação

| Provedor | Custo | Velocidade | Qualidade | Uso Recomendado |
|----------|-------|-----------|-----------|-----------------|
| **Ollama** | Gratuito | Médio | Bom | Uso geral, desenvolvimento |
| **DeepSeek** | $5 grátis | Rápido | Excelente (código) | Geração de código |
| **Groq** | Gratuito | Ultra-rápido | Excelente | Processamento em massa |
| **Gemini** | Gratuito | Rápido | Excelente | Multimodal, visão |
| **Anthropic** | $5 grátis | Médio | Premium | Tarefas complexas |
| **Stable Diffusion** | Gratuito | Lento | Bom | Geração de imagens |

---

## 🚀 Próximos Passos

1. **Criar contas** nos provedores desejados
2. **Obter API keys** e adicionar ao `.env`
3. **Testar cada node** no n8n
4. **Criar workflows** específicos para cada caso de uso
5. **Monitorar custos** (APIs pagas)

---

**Atualizado:** 09/05/2026  
**Workflow n8n:** http://localhost:5678/workflow/AGfYwJHxDGJd1TeH
