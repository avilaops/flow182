/**
 * Exemplos de Integração de IA no Flow182
 * 
 * Este arquivo demonstra como integrar diferentes provedores de IA
 * no Flow182 para geração de código, análise e processamento.
 */

import { z } from 'zod';

// ============================================================================
// 1. OLLAMA (Local) - RECOMENDADO PARA DESENVOLVIMENTO
// ============================================================================

export interface OllamaRequest {
  model: string;
  prompt: string;
  stream?: boolean;
  options?: {
    temperature?: number;
    num_predict?: number;
  };
}

export interface OllamaResponse {
  model: string;
  created_at: string;
  response: string;
  done: boolean;
}

/**
 * Cliente Ollama - 100% Local e Gratuito
 */
export async function generateWithOllama(
  prompt: string,
  model = 'llama3.2:1b'
): Promise<string> {
  const url = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
  
  const response = await fetch(`${url}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: {
        temperature: 0.7,
        num_predict: 2048
      }
    } satisfies OllamaRequest)
  });

  if (!response.ok) {
    throw new Error(`Ollama error: ${response.statusText}`);
  }

  const data: OllamaResponse = await response.json();
  return data.response;
}

// ============================================================================
// 2. DEEPSEEK - EXCELENTE PARA GERAÇÃO DE CÓDIGO
// ============================================================================

export interface DeepSeekMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface DeepSeekRequest {
  model: string;
  messages: DeepSeekMessage[];
  temperature?: number;
  max_tokens?: number;
}

export interface DeepSeekResponse {
  id: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Cliente DeepSeek - Especializado em Código
 * API Key: https://platform.deepseek.com
 */
export async function generateCodeWithDeepSeek(
  prompt: string,
  systemPrompt = 'You are an expert programmer.'
): Promise<string> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY not configured');
  }

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'deepseek-coder',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 4096
    } satisfies DeepSeekRequest)
  });

  if (!response.ok) {
    throw new Error(`DeepSeek error: ${response.statusText}`);
  }

  const data: DeepSeekResponse = await response.json();
  return data.choices[0]?.message.content || '';
}

// ============================================================================
// 3. GROQ - ULTRA-RÁPIDO E GRATUITO
// ============================================================================

export interface GroqRequest {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  temperature?: number;
  max_tokens?: number;
}

export interface GroqResponse {
  id: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
  }>;
}

/**
 * Cliente Groq - Processamento Ultra-Rápido
 * API Key: https://console.groq.com
 */
export async function generateWithGroq(
  prompt: string,
  model = 'llama-3.3-70b-versatile'
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY not configured');
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 2048
    } satisfies GroqRequest)
  });

  if (!response.ok) {
    throw new Error(`Groq error: ${response.statusText}`);
  }

  const data: GroqResponse = await response.json();
  return data.choices[0]?.message.content || '';
}

// ============================================================================
// 4. GOOGLE GEMINI - MULTIMODAL E GRATUITO
// ============================================================================

export interface GeminiRequest {
  contents: Array<{
    parts: Array<{
      text?: string;
      inline_data?: {
        mime_type: string;
        data: string; // base64
      };
    }>;
  }>;
  generationConfig?: {
    temperature?: number;
    maxOutputTokens?: number;
  };
}

export interface GeminiResponse {
  candidates: Array<{
    content: {
      parts: Array<{
        text: string;
      }>;
    };
  }>;
}

/**
 * Cliente Google Gemini - Multimodal (texto + imagem)
 * API Key: https://aistudio.google.com/apikey
 */
export async function generateWithGemini(
  prompt: string,
  model = 'gemini-1.5-flash'
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY not configured');
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048
        }
      } satisfies GeminiRequest)
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini error: ${response.statusText}`);
  }

  const data: GeminiResponse = await response.json();
  return data.candidates[0]?.content.parts[0]?.text || '';
}

// ============================================================================
// 5. STABLE DIFFUSION - GERAÇÃO DE IMAGENS LOCAL
// ============================================================================

export interface StableDiffusionRequest {
  prompt: string;
  negative_prompt?: string;
  steps?: number;
  width?: number;
  height?: number;
  cfg_scale?: number;
  sampler_name?: string;
}

export interface StableDiffusionResponse {
  images: string[]; // base64
  info: string;
}

/**
 * Cliente Stable Diffusion WebUI - Geração de Imagens
 * Requisito: WebUI rodando em http://localhost:7860
 * Iniciar: cd ../stable-diffusion && .\webui-user.bat
 */
export async function generateImageWithSD(
  prompt: string,
  options?: Partial<StableDiffusionRequest>
): Promise<string> {
  const url = process.env.STABLE_DIFFUSION_URL || 'http://localhost:7860';

  const response = await fetch(`${url}/sdapi/v1/txt2img`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      negative_prompt: 'ugly, blurry, low quality',
      steps: 20,
      width: 512,
      height: 512,
      cfg_scale: 7,
      sampler_name: 'Euler a',
      ...options
    } satisfies StableDiffusionRequest)
  });

  if (!response.ok) {
    throw new Error(`Stable Diffusion error: ${response.statusText}`);
  }

  const data: StableDiffusionResponse = await response.json();
  return data.images[0] || ''; // Retorna primeira imagem em base64
}

// ============================================================================
// 6. ORQUESTRADOR MULTI-IA
// ============================================================================

export interface AIProvider {
  name: string;
  generate: (prompt: string) => Promise<string>;
  available: boolean;
  cost: 'free' | 'credits' | 'paid';
}

/**
 * Orquestrador que tenta múltiplos provedores até obter sucesso
 */
export class MultiAIOrchestrator {
  private providers: AIProvider[] = [];

  constructor() {
    // Adiciona provedores na ordem de preferência
    this.addProvider({
      name: 'Ollama',
      generate: (p) => generateWithOllama(p),
      available: !!process.env.OLLAMA_URL,
      cost: 'free'
    });

    this.addProvider({
      name: 'Groq',
      generate: (p) => generateWithGroq(p),
      available: !!process.env.GROQ_API_KEY,
      cost: 'free'
    });

    this.addProvider({
      name: 'Gemini',
      generate: (p) => generateWithGemini(p),
      available: !!process.env.GEMINI_API_KEY,
      cost: 'free'
    });

    this.addProvider({
      name: 'DeepSeek',
      generate: (p) => generateCodeWithDeepSeek(p),
      available: !!process.env.DEEPSEEK_API_KEY,
      cost: 'credits'
    });
  }

  private addProvider(provider: AIProvider) {
    if (provider.available) {
      this.providers.push(provider);
    }
  }

  /**
   * Tenta gerar com fallback automático
   */
  async generate(prompt: string): Promise<{ result: string; provider: string }> {
    const errors: string[] = [];

    for (const provider of this.providers) {
      try {
        console.log(`[AI] Tentando ${provider.name}...`);
        const result = await provider.generate(prompt);
        console.log(`[AI] ✅ Sucesso com ${provider.name}`);
        return { result, provider: provider.name };
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        errors.push(`${provider.name}: ${errorMsg}`);
        console.log(`[AI] ❌ Falha com ${provider.name}: ${errorMsg}`);
      }
    }

    throw new Error(
      `Todos os provedores de IA falharam:\n${errors.join('\n')}`
    );
  }

  /**
   * Lista provedores disponíveis
   */
  getAvailableProviders(): string[] {
    return this.providers.map(p => p.name);
  }
}

// ============================================================================
// EXEMPLO DE USO
// ============================================================================

/**
 * Exemplo: Gerar código Next.js com fallback automático
 */
export async function generateNextJsComponent(
  description: string
): Promise<string> {
  const orchestrator = new MultiAIOrchestrator();

  const prompt = `
Crie um componente React/Next.js funcional em TypeScript que implementa:
${description}

Requisitos:
- Use TypeScript
- Use TailwindCSS para estilização
- Use React Server Components se possível
- Inclua validação com Zod se necessário
- Siga padrões do Next.js 14 App Router

Retorne APENAS o código, sem explicações.
`;

  const { result, provider } = await orchestrator.generate(prompt);

  console.log(`Código gerado por: ${provider}`);
  return result;
}

/**
 * Exemplo: Gerar prompt melhorado para Stable Diffusion
 */
export async function enhanceImagePrompt(
  userPrompt: string
): Promise<string> {
  const orchestrator = new MultiAIOrchestrator();

  const prompt = `
Melhore este prompt para Stable Diffusion:
"${userPrompt}"

Adicione:
- Detalhes artísticos (estilo, iluminação, composição)
- Qualidade técnica (4k, detailed, sharp)
- Atmosfera e mood

Retorne APENAS o prompt melhorado, sem explicações.
`;

  const { result } = await orchestrator.generate(prompt);
  return result;
}

// ============================================================================
// SCHEMA DE VALIDAÇÃO
// ============================================================================

export const AIConfigSchema = z.object({
  // Ollama (local)
  OLLAMA_URL: z.string().url().optional(),
  OLLAMA_MODEL: z.string().optional(),
  
  // APIs externas
  DEEPSEEK_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  
  // Stable Diffusion
  STABLE_DIFFUSION_URL: z.string().url().optional()
});

export type AIConfig = z.infer<typeof AIConfigSchema>;
