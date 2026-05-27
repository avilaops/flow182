/**
 * Provider Registry - Sistema de registro dinâmico de providers
 * 
 * Permite adicionar/remover providers em runtime sem reiniciar a aplicação.
 * Útil para:
 * - Plugin system
 * - Hot reload de providers
 * - A/B testing de providers
 * - Feature flags por provider
 */

import type { AIProvider } from './provider';

export interface ProviderMetadata {
  enabled: boolean;
  priority: number; // Maior = mais prioridade no fallback
  tags: string[];
  description?: string;
  configRequired: string[]; // Ex: ['OPENAI_API_KEY']
}

class ProviderRegistry {
  private providers: Map<string, { provider: AIProvider; metadata: ProviderMetadata }> = new Map();
  private listeners: Array<(event: RegistryEvent) => void> = [];

  /**
   * Registra um provider
   */
  register(
    provider: AIProvider,
    metadata: Partial<ProviderMetadata> = {},
  ): void {
    const fullMetadata: ProviderMetadata = {
      enabled: true,
      priority: 0,
      tags: [],
      configRequired: [],
      ...metadata,
    };

    this.providers.set(provider.name, {
      provider,
      metadata: fullMetadata,
    });

    this.emit({
      type: 'provider-registered',
      provider: provider.name,
      timestamp: Date.now(),
    });

    console.log(`[ProviderRegistry] Registered: ${provider.name}`);
  }

  /**
   * Remove um provider
   */
  unregister(providerName: string): boolean {
    const removed = this.providers.delete(providerName);

    if (removed) {
      this.emit({
        type: 'provider-unregistered',
        provider: providerName,
        timestamp: Date.now(),
      });

      console.log(`[ProviderRegistry] Unregistered: ${providerName}`);
    }

    return removed;
  }

  /**
   * Habilita/desabilita provider
   */
  setEnabled(providerName: string, enabled: boolean): void {
    const entry = this.providers.get(providerName);
    if (!entry) {
      throw new Error(`Provider not found: ${providerName}`);
    }

    entry.metadata.enabled = enabled;

    this.emit({
      type: enabled ? 'provider-enabled' : 'provider-disabled',
      provider: providerName,
      timestamp: Date.now(),
    });
  }

  /**
   * Atualiza prioridade
   */
  setPriority(providerName: string, priority: number): void {
    const entry = this.providers.get(providerName);
    if (!entry) {
      throw new Error(`Provider not found: ${providerName}`);
    }

    entry.metadata.priority = priority;

    this.emit({
      type: 'provider-priority-changed',
      provider: providerName,
      timestamp: Date.now(),
      data: { priority },
    });
  }

  /**
   * Adiciona tags
   */
  addTags(providerName: string, tags: string[]): void {
    const entry = this.providers.get(providerName);
    if (!entry) {
      throw new Error(`Provider not found: ${providerName}`);
    }

    entry.metadata.tags = [...new Set([...entry.metadata.tags, ...tags])];
  }

  /**
   * Retorna provider por nome
   */
  get(providerName: string): AIProvider | undefined {
    return this.providers.get(providerName)?.provider;
  }

  /**
   * Retorna todos os providers
   */
  getAll(): AIProvider[] {
    return Array.from(this.providers.values())
      .filter((entry) => entry.metadata.enabled)
      .map((entry) => entry.provider);
  }

  /**
   * Retorna providers habilitados ordenados por prioridade
   */
  getEnabled(): AIProvider[] {
    return Array.from(this.providers.values())
      .filter((entry) => entry.metadata.enabled)
      .sort((a, b) => b.metadata.priority - a.metadata.priority)
      .map((entry) => entry.provider);
  }

  /**
   * Busca providers por tag
   */
  getByTag(tag: string): AIProvider[] {
    return Array.from(this.providers.values())
      .filter(
        (entry) =>
          entry.metadata.enabled && entry.metadata.tags.includes(tag),
      )
      .map((entry) => entry.provider);
  }

  /**
   * Retorna metadata de um provider
   */
  getMetadata(providerName: string): ProviderMetadata | undefined {
    return this.providers.get(providerName)?.metadata;
  }

  /**
   * Lista todos os providers com metadata
   */
  list(): Array<{ provider: AIProvider; metadata: ProviderMetadata }> {
    return Array.from(this.providers.values());
  }

  /**
   * Verifica se provider está registrado e habilitado
   */
  isEnabled(providerName: string): boolean {
    const entry = this.providers.get(providerName);
    return entry?.metadata.enabled || false;
  }

  /**
   * Verifica se todas as configurações necessárias estão presentes
   */
  isConfigured(providerName: string): boolean {
    const entry = this.providers.get(providerName);
    if (!entry) return false;

    return entry.metadata.configRequired.every(
      (key) => process.env[key] !== undefined && process.env[key] !== '',
    );
  }

  /**
   * Adiciona listener para eventos
   */
  on(listener: (event: RegistryEvent) => void): () => void {
    this.listeners.push(listener);

    // Retorna função para remover listener
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  /**
   * Emite evento
   */
  private emit(event: RegistryEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error('[ProviderRegistry] Listener error:', err);
      }
    });
  }

  /**
   * Limpa todos os providers
   */
  clear(): void {
    this.providers.clear();

    this.emit({
      type: 'registry-cleared',
      timestamp: Date.now(),
    });
  }

  /**
   * Retorna estatísticas
   */
  getStats(): {
    total: number;
    enabled: number;
    disabled: number;
    configured: number;
    byTag: Record<string, number>;
  } {
    const entries = Array.from(this.providers.values());

    const stats = {
      total: entries.length,
      enabled: entries.filter((e) => e.metadata.enabled).length,
      disabled: entries.filter((e) => !e.metadata.enabled).length,
      configured: entries.filter((e) =>
        e.metadata.configRequired.every((k) => process.env[k]),
      ).length,
      byTag: {} as Record<string, number>,
    };

    // Conta por tag
    entries.forEach((entry) => {
      entry.metadata.tags.forEach((tag) => {
        stats.byTag[tag] = (stats.byTag[tag] || 0) + 1;
      });
    });

    return stats;
  }
}

export type RegistryEvent =
  | { type: 'provider-registered'; provider: string; timestamp: number }
  | { type: 'provider-unregistered'; provider: string; timestamp: number }
  | { type: 'provider-enabled'; provider: string; timestamp: number }
  | { type: 'provider-disabled'; provider: string; timestamp: number }
  | { type: 'provider-priority-changed'; provider: string; timestamp: number; data: any }
  | { type: 'registry-cleared'; timestamp: number };

// Singleton global
export const providerRegistry = new ProviderRegistry();

/**
 * Helper: Auto-registra providers com metadata inferida
 */
export function autoRegisterProvider(provider: AIProvider): void {
  const metadata: Partial<ProviderMetadata> = {
    enabled: true,
    priority: 0,
    tags: [],
  };

  // Detecta configuração necessária baseada no nome
  const envKey = `${provider.name.toUpperCase()}_API_KEY`;
  if (process.env[envKey] !== undefined) {
    metadata.configRequired = [envKey];
  }

  // Adiciona tags baseadas no nome
  if (provider.name.includes('gpt') || provider.name === 'openai') {
    metadata.tags = ['gpt', 'openai', 'commercial'];
  } else if (provider.name === 'ollama') {
    metadata.tags = ['local', 'free', 'self-hosted'];
  } else if (provider.name === 'groq') {
    metadata.tags = ['fast', 'cloud', 'free-tier'];
  } else if (provider.name.includes('claude') || provider.name === 'anthropic') {
    metadata.tags = ['claude', 'anthropic', 'commercial'];
  }

  providerRegistry.register(provider, metadata);
}
