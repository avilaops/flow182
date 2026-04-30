/**
 * Provider Rate Limiter - Limites específicos por provider
 * 
 * Cada provider tem seus próprios limites de API:
 * - OpenAI: 3,500 RPM (Tier 1)
 * - Anthropic: 1,000 RPM (Tier 1)
 * - Groq: 30 RPM (free tier)
 * - Ollama: ilimitado (local)
 * 
 * Este sistema garante que não ultrapassamos os limites.
 */

interface RateLimitConfig {
  requestsPerMinute: number;
  requestsPerDay: number;
  tokensPerMinute: number;
  tokensPerDay: number;
}

interface RateLimitState {
  requests: number[];
  tokens: number[];
}

class ProviderRateLimiter {
  private limits: Map<string, RateLimitConfig> = new Map();
  private state: Map<string, RateLimitState> = new Map();

  constructor() {
    // Configuração de limites por provider
    this.limits.set('openai', {
      requestsPerMinute: 3500,
      requestsPerDay: 10000,
      tokensPerMinute: 90000,
      tokensPerDay: 2000000,
    });

    this.limits.set('anthropic', {
      requestsPerMinute: 1000,
      requestsPerDay: 10000,
      tokensPerMinute: 100000,
      tokensPerDay: 1000000,
    });

    this.limits.set('groq', {
      requestsPerMinute: 30,
      requestsPerDay: 14400,
      tokensPerMinute: 6000,
      tokensPerDay: 500000,
    });

    this.limits.set('ollama', {
      requestsPerMinute: Infinity,
      requestsPerDay: Infinity,
      tokensPerMinute: Infinity,
      tokensPerDay: Infinity,
    });

    // Limpeza periódica de dados antigos
    setInterval(() => this.cleanup(), 60000); // A cada 1 minuto
  }

  /**
   * Verifica se pode fazer request
   */
  canMakeRequest(provider: string, estimatedTokens: number = 0): boolean {
    const limits = this.limits.get(provider);
    if (!limits) {
      return true; // Se não tem limite configurado, permite
    }

    const state = this.getState(provider);
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    const oneDayAgo = now - 86400000;

    // Conta requests e tokens no último minuto
    const recentRequests = state.requests.filter((t) => t > oneMinuteAgo);
    const recentTokens = state.tokens.filter((t) => t > oneMinuteAgo);

    // Conta requests e tokens no último dia
    const dayRequests = state.requests.filter((t) => t > oneDayAgo);
    const dayTokens = state.tokens.filter((t) => t > oneDayAgo);

    // Verifica limites
    const withinMinuteLimit =
      recentRequests.length < limits.requestsPerMinute &&
      recentTokens.length + estimatedTokens < limits.tokensPerMinute;

    const withinDayLimit =
      dayRequests.length < limits.requestsPerDay &&
      dayTokens.length + estimatedTokens < limits.tokensPerDay;

    return withinMinuteLimit && withinDayLimit;
  }

  /**
   * Registra uma request
   */
  recordRequest(provider: string, tokens: number = 0): void {
    const state = this.getState(provider);
    const now = Date.now();

    state.requests.push(now);

    // Adiciona tokens individualmente (cada token é um timestamp)
    for (let i = 0; i < tokens; i++) {
      state.tokens.push(now);
    }
  }

  /**
   * Retorna tempo de espera necessário (em ms)
   */
  getWaitTime(provider: string, estimatedTokens: number = 0): number {
    if (this.canMakeRequest(provider, estimatedTokens)) {
      return 0;
    }

    const limits = this.limits.get(provider);
    if (!limits) {
      return 0;
    }

    const state = this.getState(provider);
    const now = Date.now();
    const oneMinuteAgo = now - 60000;

    const recentRequests = state.requests.filter((t) => t > oneMinuteAgo);

    if (recentRequests.length >= limits.requestsPerMinute) {
      // Precisa esperar até o request mais antigo sair da janela
      const oldestRequest = Math.min(...recentRequests);
      return oldestRequest + 60000 - now;
    }

    return 60000; // Default: 1 minuto
  }

  /**
   * Retorna uso atual do provider
   */
  getUsage(provider: string): {
    requestsLastMinute: number;
    requestsLastDay: number;
    tokensLastMinute: number;
    tokensLastDay: number;
    limits: RateLimitConfig | null;
  } {
    const state = this.getState(provider);
    const limits = this.limits.get(provider) || null;
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    const oneDayAgo = now - 86400000;

    return {
      requestsLastMinute: state.requests.filter((t) => t > oneMinuteAgo).length,
      requestsLastDay: state.requests.filter((t) => t > oneDayAgo).length,
      tokensLastMinute: state.tokens.filter((t) => t > oneMinuteAgo).length,
      tokensLastDay: state.tokens.filter((t) => t > oneDayAgo).length,
      limits,
    };
  }

  private getState(provider: string): RateLimitState {
    if (!this.state.has(provider)) {
      this.state.set(provider, { requests: [], tokens: [] });
    }
    return this.state.get(provider)!;
  }

  private cleanup(): void {
    const oneDayAgo = Date.now() - 86400000;

    for (const [_, state] of this.state) {
      state.requests = state.requests.filter((t) => t > oneDayAgo);
      state.tokens = state.tokens.filter((t) => t > oneDayAgo);
    }
  }

  /**
   * Reseta contadores (para testes)
   */
  reset(provider?: string): void {
    if (provider) {
      this.state.delete(provider);
    } else {
      this.state.clear();
    }
  }
}

// Singleton
export const providerRateLimiter = new ProviderRateLimiter();

/**
 * Helper: Aguarda até poder fazer request
 */
export async function waitForRateLimit(
  provider: string,
  estimatedTokens: number = 0,
): Promise<void> {
  const waitTime = providerRateLimiter.getWaitTime(provider, estimatedTokens);

  if (waitTime > 0) {
    console.log(`[Rate Limit] Waiting ${waitTime}ms for ${provider}`);
    await new Promise((resolve) => setTimeout(resolve, waitTime));
  }
}
