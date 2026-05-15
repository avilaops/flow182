/**
 * Providers Overview
 *
 * Documentação inline do sistema extensível de AI providers do Flow182.
 * Este arquivo é mantido como módulo TypeScript válido para não quebrar
 * `tsc --noEmit`; exemplos executáveis devem viver em testes ou scripts.
 *
 * Providers built-in:
 * - Ollama: local/cloud, privado, prefixo `ollama:`.
 * - Groq: cloud rápido/free-tier, prefixo `groq:`.
 * - OpenAI: GPT comerciais, prefixo `openai:`.
 * - Anthropic: Claude, prefixo `anthropic:`.
 * - Mistral: modelos europeus/multilíngues, prefixo `mistral:`.
 * - Cohere: Command R/R+, prefixo `cohere:`.
 * - Perplexity: busca web/citações, prefixo `perplexity:`.
 * - Together: modelos open-source hospedados, prefixo `together:`.
 * - Replicate: marketplace de modelos, prefixo `replicate:`.
 *
 * Uso esperado em código real:
 * - `ai.complete({ messages: [{ role: 'user', content: 'Hello!' }] })`
 * - `ai.complete({ model: 'groq:llama-3.3-70b-versatile', messages })`
 * - `ai.stream({ model: 'anthropic:claude-3-5-sonnet-20241022', messages })`
 *
 * Configuração:
 * - Providers via env: `OLLAMA_BASE_URL`, `GROQ_API_KEY`, `OPENAI_API_KEY`, etc.
 * - Fallback via `AI_FALLBACK_PROVIDERS=groq,openai,ollama`.
 * - Registry runtime via `providerRegistry`.
 *
 * Observabilidade:
 * - Custos: `aiCostTracker`.
 * - Métricas: `aiMetrics`.
 * - Rate limiting: `providerRateLimiter`.
 * - Comparação de modelos: `modelComparison`.
 */

export {};
