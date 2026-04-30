import type { AIProvider, AICompletionOptions, AICompletionResult, AIModelInfo } from './provider';
import { OllamaProvider } from './providers/ollama';
import { GroqProvider } from './providers/groq';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';
import { MistralProvider } from './providers/mistral';
import { CohereProvider } from './providers/cohere';
import { PerplexityProvider } from './providers/perplexity';
import { TogetherProvider } from './providers/together';
import { ReplicateProvider } from './providers/replicate';
import { completeWithFallback, streamWithFallback } from './fallback';
import { aiMetrics } from './metrics';
import { memoryCache } from './memory-cache';
import { buildCacheKey } from './cache';
import { recordAICost } from './cost-tracker';
import { providerRateLimiter } from './provider-rate-limit';
import { providerRegistry, autoRegisterProvider } from './provider-registry';

/**
 * AI Router - Gerencia todos os providers e roteia requests automaticamente
 * 
 * Adicionar um novo provider:
 * 1. Criar classe que implementa AIProvider
 * 2. Adicionar ao array DEFAULT_PROVIDERS
 * 3. Pronto! O router detecta automaticamente pelo prefixo
 */

const DEFAULT_PROVIDERS: AIProvider[] = [
  new OllamaProvider(),
  new GroqProvider(),
  new OpenAIProvider(),
  new AnthropicProvider(),
  new MistralProvider(),
  new CohereProvider(),
  new PerplexityProvider(),
  new TogetherProvider(),
  new ReplicateProvider(),
];

class AIRouter {
  private providers: Map<string, AIProvider> = new Map();
  private defaultProvider: AIProvider | null = null;
  private fallbackEnabled: boolean = false;
  private fallbackProviders: AIProvider[] = [];

  constructor(providers: AIProvider[] = DEFAULT_PROVIDERS) {
    providers.forEach((p) => {
      this.providers.set(p.prefix, p);
      this.providers.set(p.name, p);
      // Auto-registra no registry
      autoRegisterProvider(p);
    });

    // Default: Ollama (ou primeiro provider disponível)
    this.defaultProvider = providers.find((p) => p.name === 'ollama') || providers[0] || null;

    // Configurar fallback se AI_FALLBACK_PROVIDERS estiver definido
    const fallbackConfig = process.env.AI_FALLBACK_PROVIDERS;
    if (fallbackConfig) {
      const fallbackNames = fallbackConfig.split(',').map((n) => n.trim());
      this.fallbackProviders = fallbackNames
        .map((name) => this.providers.get(name))
        .filter((p): p is AIProvider => p !== undefined);
      this.fallbackEnabled = this.fallbackProviders.length > 0;
    }

    console.log(`[AIRouter] Initialized with ${providers.length} providers`);
    console.log(`[AIRouter] Registry: ${providerRegistry.getStats().total} total, ${providerRegistry.getStats().enabled} enabled`);
  }

  /**
   * Encontra o provider certo para um modelo
   */
  private getProvider(modelId: string): AIProvider {
    // Procura por prefixo (ex: 'ollama:gemma3:4b' -> OllamaProvider)
    for (const [_, provider] of this.providers) {
      if (provider.supportsModel(modelId)) {
        return provider;
      }
    }

    // Se não tiver prefixo, usa provider padrão
    if (this.defaultProvider) {
      return this.defaultProvider;
    }

    throw new Error(`No AI provider found for model: ${modelId}`);
  }

  /**
   * Executa completion usando o provider correto (com fallback e métricas)
   */
  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const startTime = Date.now();
    const provider = this.getProvider(options.model);

    // Gera chave de cache baseada nas mensagens
    const cacheKey = buildCacheKey({
      model: options.model,
      messages: options.messages,
    });

    // Tenta pegar do cache em memória primeiro
    const cached = memoryCache.get<AICompletionResult>(cacheKey);
    if (cached) {
      // Record cache hit
      aiMetrics.record({
        provider: cached.provider,
        model: cached.model,
        latencyMs: Date.now() - startTime,
        tokens: cached.totalTokens,
        cacheHit: true,
        success: true,
        timestamp: Date.now(),
      });

      return cached;
    }

    try {
      let result: AICompletionResult;
// Verifica rate limit do provider
      const canProceed = providerRateLimiter.canMakeRequest(provider.name, options.maxTokens || 2000);
      if (!canProceed) {
        throw new Error(`Rate limit exceeded for provider ${provider.name}`);
      }

      if (this.fallbackEnabled && this.fallbackProviders.length > 0) {
        // Com fallback
        const fallbackResult = await completeWithFallback(
          provider,
          this.fallbackProviders,
          options,
        );
        result = fallbackResult;
      } else {
        // Sem fallback
        result = await provider.complete(options);
      }

      // Registra uso de rate limit
      providerRateLimiter.recordRequest(result.provider, result.totalTokens || 0); result = await provider.complete(options);
      }

      // Salva no cache (5 minutos)
      memoryCache.set(cacheKey, result, 300);

      // Record metrics
      aiMetrics.record({
        provider: result.provider,
        model: result.model,
        latencyMs: Date.now() - startTime,
        tokens: result.totalTokens,
        cacheHit: false,
        success: true,
        timestamp: Date.now(),
      });

      return result;
    } catch (err: any) {
      // Record error
      aiMetrics.record({
        provider: provider.name,
        model: options.model,
        latencyMs: Date.now() - startTime,
        tokens: null,
        cacheHit: false,
        success: false,
        error: err.message,
        timestamp: Date.now(),
      });

      throw err;
    }
  }

  /**
   * Executa streaming usando o provider correto (com fallback)
   */
  async stream(options: AICompletionOptions): Promise<ReadableStream<Uint8Array>> {
    const provider = this.getProvider(options.model);
    
    if (!provider.stream) {
      throw new Error(`Provider ${provider.name} does not support streaming`);
    }

    if (this.fallbackEnabled && this.fallbackProviders.length > 0) {
      const result = await streamWithFallback(provider, this.fallbackProviders, options);
      return result.stream;
    }

    return provider.stream(options);
  }

  /**
   * Retorna estatísticas de uso dos providers
   */
  getMetrics(providerName?: string) {
    return providerName ? aiMetrics.getStats(providerName) : aiMetrics.getProviders();
  }

  /**
   * Lista TODOS os modelos de TODOS os providers
   */
  async listAllModels(): Promise<AIModelInfo[]> {
    const promises = Array.from(this.providers.values()).map((p) =>
      p.listModels().catch(() => []),
    );

    const results = await Promise.all(promises);
    return results.flat();
  }

  /**
   * Lista modelos de um provider específico
   */
  async listModels(providerName: string): Promise<AIModelInfo[]> {
    const provider = this.providers.get(providerName);
    if (!provider) return [];

    return provider.listModels().catch(() => []);
  }

  /**
   * Health check de todos os providers
   */
  async healthCheckAll(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    for (const [name, provider] of this.providers) {
      if (provider.healthCheck) {
        results[name] = await provider.healthCheck().catch(() => false);
      } else {
        results[name] = true; // assume OK se não tem health check
      }
    }

    return results;
  }

  /**
   * Retorna info de um provider
   */
  getProviderInfo(providerName: string): AIProvider | undefined {
    return this.providers.get(providerName);
  }

  /**
   * Lista todos os providers disponíveis
   */
  getProviders(): AIProvider[] {
    return Array.from(new Set(this.providers.values()));
  }

  /**
   * Adiciona provider em runtime
   */
  addProvider(provider: AIProvider): void {
    if (!this.providers.has(provider.name)) {
      this.providers.set(provider.prefix, provider);
      this.providers.set(provider.name, provider);
      autoRegisterProvider(provider);
      console.log(`[AIRouter] Added provider: ${provider.name}`);
    }
  }

  /**
   * Remove provider em runtime
   */
  removeProvider(providerName: string): boolean {
    const provider = this.providers.get(providerName);
    if (provider) {
      this.providers.delete(provider.name);
      this.providers.delete(provider.prefix);
      providerRegistry.unregister(providerName);
      console.log(`[AIRouter] Removed provider: ${providerName}`);
      return true;
    }
    return false;
  }

  /**
   * Habilita/desabilita provider via registry
   */
  setProviderEnabled(providerName: string, enabled: boolean): void {
    providerRegistry.setEnabled(providerName, enabled);
    console.log(`[AIRouter] Provider ${providerName}: ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Define prioridade de provider para fallback
   */
  setProviderPriority(providerName: string, priority: number): void {
    providerRegistry.setPriority(providerName, priority);
  }

  /**
   * Retorna estatísticas do registry
   */
  getRegistryStats() {
    return providerRegistry.getStats();
  }

  /**
   * Busca providers por tag
   */
  getProvidersByTag(tag: string): AIProvider[] {
    return providerRegistry.getByTag(tag);
  }
}

// Singleton global
export const aiRouter = new AIRouter();

// Exports convenientes
export const complete = (options: AICompletionOptions) => aiRouter.complete(options);
export const stream = (options: AICompletionOptions) => aiRouter.stream(options);
export const listModels = () => aiRouter.listAllModels();
export const healthCheck = () => aiRouter.healthCheckAll();
