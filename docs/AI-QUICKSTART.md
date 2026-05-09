# 🚀 Guia Rápido: IA no Flow182 + n8n

## ⚡ Setup Rápido (5 minutos)

### 1. Verificar se Ollama está rodando

```powershell
# Verificar status
curl http://127.0.0.1:11434/api/tags

# Testar modelo llama3.2:1b
curl http://127.0.0.1:11434/api/generate -Method POST -Body '{"model":"llama3.2:1b","prompt":"Hello"}' -ContentType "application/json"
```

✅ **Ollama funcionando** → Pronto para usar IA local!

---

### 2. Testar API de IA do Flow182

```powershell
# Verificar provedores disponíveis
curl http://localhost:3183/api/v1/ai/generate

# Gerar texto (auto-fallback)
curl http://localhost:3183/api/v1/ai/generate -Method POST `
  -Body '{"prompt":"Crie um botão React","provider":"auto"}' `
  -ContentType "application/json"

# Gerar com Ollama específico
curl http://localhost:3183/api/v1/ai/generate -Method POST `
  -Body '{"prompt":"Hello world","provider":"ollama"}' `
  -ContentType "application/json"
```

---

### 3. (Opcional) Obter API Keys Gratuitas

#### DeepSeek - Excelente para Código
1. Ir para https://platform.deepseek.com
2. Criar conta (email + senha)
3. API Keys → Create new key
4. Copiar key: `sk-xxxxx`
5. Adicionar no `.env.local`:
   ```env
   DEEPSEEK_API_KEY=sk-xxxxx
   ```

#### Groq - Ultra-rápido
1. Ir para https://console.groq.com
2. Sign up (Google/GitHub)
3. API Keys → Create API Key
4. Copiar key: `gsk-xxxxx`
5. Adicionar no `.env.local`:
   ```env
   GROQ_API_KEY=gsk-xxxxx
   ```

#### Google Gemini - Multimodal
1. Ir para https://aistudio.google.com/apikey
2. Get API key → Create API key
3. Copiar key: `AIzaSyxxxxx`
4. Adicionar no `.env.local`:
   ```env
   GEMINI_API_KEY=AIzaSyxxxxx
   ```

---

## 🔧 Configurar n8n

### Importar Workflow Template

1. Abrir n8n: http://localhost:5678
2. Clicar em **"+"** → **"Import from File"**
3. Selecionar: `docs/n8n-workflow-ai-template.json`
4. Workflow **"Flow182 → Multi-AI Pipeline"** será criado

### Nodes do Workflow:

```
1. Manual Trigger
   ↓
2. Flow182 AI (Auto) ← Tenta todos os provedores
   ↓
3. Refinar com Ollama ← Processamento local
   ↓
4. Gerar Imagem (SD) ← Stable Diffusion (se rodando)
   ↓
5. Verificar Provedores ← Lista disponíveis
```

---

## 🎨 Usar Stable Diffusion (Opcional)

### Iniciar WebUI:

```powershell
cd ..\stable-diffusion
.\webui-user.bat
```

Aguardar até ver: `Running on local URL: http://127.0.0.1:7860`

### Testar geração de imagem:

```powershell
curl http://localhost:3183/api/v1/ai/image -Method POST `
  -Body '{"prompt":"beautiful sunset, 4k","width":512,"height":512}' `
  -ContentType "application/json"
```

Retorna imagem em base64.

---

## 📊 Exemplos de Uso

### Exemplo 1: Gerar componente React

**Request:**
```json
POST http://localhost:3183/api/v1/ai/generate
{
  "prompt": "Crie um Card component com título, descrição e botão usando TailwindCSS",
  "provider": "auto"
}
```

**Response:**
```json
{
  "success": true,
  "result": "export function Card({ title, description }) { ... }",
  "provider": "Ollama",
  "tokensUsed": 487
}
```

---

### Exemplo 2: Multi-provider com fallback

```typescript
import { MultiAIOrchestrator } from '@/core/ai/multi-provider';

const orchestrator = new MultiAIOrchestrator();

// Tenta Ollama → Groq → Gemini → DeepSeek (ordem de preferência)
const { result, provider } = await orchestrator.generate(
  "Escreva uma função TypeScript para validar email"
);

console.log(`Código gerado por: ${provider}`);
console.log(result);
```

---

### Exemplo 3: Workflow n8n → Flow182

**n8n HTTP Request Node:**
```json
{
  "method": "POST",
  "url": "http://localhost:3183/api/v1/ai/generate",
  "body": {
    "prompt": "{{ $json.userInput }}",
    "provider": "ollama"
  }
}
```

---

## 🔍 Debug

### Verificar quais provedores estão configurados:

```powershell
curl http://localhost:3183/api/v1/ai/generate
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

### Verificar Stable Diffusion:

```powershell
curl http://localhost:3183/api/v1/ai/image
```

---

## 📚 Arquivos Criados

- ✅ `src/core/ai/multi-provider.ts` → Clientes para todos os provedores
- ✅ `src/app/api/v1/ai/generate/route.ts` → API de geração de texto
- ✅ `src/app/api/v1/ai/image/route.ts` → API de geração de imagens
- ✅ `docs/n8n-ai-setup.md` → Documentação completa
- ✅ `docs/n8n-workflow-ai-template.json` → Template de workflow
- ✅ `.env.local` → Configurações de IA

---

## 🎯 Próximos Passos

1. **Testar API local:** `curl http://localhost:3183/api/v1/ai/generate`
2. **Obter API keys gratuitas** (DeepSeek, Groq, Gemini)
3. **Adicionar keys no `.env.local`**
4. **Reiniciar Flow182:** `npm run dev`
5. **Importar workflow n8n:** `n8n-workflow-ai-template.json`
6. **Executar workflow** e testar fallback automático

---

**Criado:** 09/05/2026  
**Stack:** Flow182 + n8n + Ollama + DeepSeek + Groq + Gemini + Stable Diffusion
