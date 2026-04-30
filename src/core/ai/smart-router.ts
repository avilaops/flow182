/**
 * Smart Model Router - Escolhe o melhor modelo baseado na tarefa
 * 
 * Analisa o prompt e seleciona automaticamente o modelo mais adequado considerando:
 * - Tipo de tarefa (código, texto, análise, criativo)
 * - Tamanho do contexto necessário
 * - Custo vs qualidade
 * - Velocidade necessária
 * - Disponibilidade de providers
 * 
 * Exemplos:
 * - "gere código TypeScript" → Prefere GPT-4 ou Claude (melhores em código)
 * - "resuma este texto" → Prefere modelos rápidos (Groq, GPT-3.5)
 * - "análise criativa" → Prefere Claude (melhor em criatividade)
 * - "tradução" → Prefere modelos rápidos
 */

export interface TaskType {
  category:
    | 'code'
    | 'analysis'
    | 'creative'
    | 'translation'
    | 'summary'
    | 'qa'
    | 'general';
  complexity: 'low' | 'medium' | 'high';
  contextSize: 'small' | 'medium' | 'large';
  priority: 'speed' | 'quality' | 'cost';
}

export interface ModelRecommendation {
  model: string;
  provider: string;
  reason: string;
  estimatedCost?: number;
  estimatedLatency?: number;
}

class SmartModelRouter {
  /**
   * Analisa prompt e detecta tipo de tarefa
   */
  analyzeTask(prompt: string, context?: string): TaskType {
    const lowerPrompt = prompt.toLowerCase();
    const fullText = (context || '') + ' ' + prompt;

    // Detecta categoria
    let category: TaskType['category'] = 'general';

    if (
      /\b(code|function|class|typescript|javascript|python|api|bug|debug|refactor)\b/i.test(
        lowerPrompt,
      )
    ) {
      category = 'code';
    } else if (/\b(analis[ea]|review|evaluate|assess|critique)\b/i.test(lowerPrompt)) {
      category = 'analysis';
    } else if (
      /\b(criativ|story|poem|imaginativ|invent|design)\b/i.test(lowerPrompt)
    ) {
      category = 'creative';
    } else if (/\b(traduz|translat|convert.*language)\b/i.test(lowerPrompt)) {
      category = 'translation';
    } else if (/\b(resum|summar|tldr|brief)\b/i.test(lowerPrompt)) {
      category = 'summary';
    } else if (/\b(question|answer|explain|what is|how to)\b/i.test(lowerPrompt)) {
      category = 'qa';
    }

    // Detecta complexidade
    let complexity: TaskType['complexity'] = 'medium';

    if (
      /\b(simple|quick|basic|fast)\b/i.test(lowerPrompt) ||
      fullText.length < 500
    ) {
      complexity = 'low';
    } else if (
      /\b(complex|advanced|detailed|comprehensive|thorough)\b/i.test(
        lowerPrompt,
      ) ||
      fullText.length > 2000
    ) {
      complexity = 'high';
    }

    // Detecta tamanho de contexto necessário
    let contextSize: TaskType['contextSize'] = 'medium';

    if (fullText.length < 1000) {
      contextSize = 'small';
    } else if (fullText.length > 5000) {
      contextSize = 'large';
    }

    // Detecta prioridade
    let priority: TaskType['priority'] = 'quality';

    if (/\b(quick|fast|rapid|urgent)\b/i.test(lowerPrompt)) {
      priority = 'speed';
    } else if (/\b(cheap|cost|budget|economical)\b/i.test(lowerPrompt)) {
      priority = 'cost';
    } else if (/\b(best|quality|accurate|precise)\b/i.test(lowerPrompt)) {
      priority = 'quality';
    }

    return { category, complexity, contextSize, priority };
  }

  /**
   * Recomenda modelo baseado no tipo de tarefa
   */
  recommend(task: TaskType): ModelRecommendation {
    // Regras de recomendação

    // Alta prioridade em custo → usar modelos gratuitos/baratos
    if (task.priority === 'cost') {
      if (task.complexity === 'low') {
        return {
          model: 'ollama:gemma3:4b',
          provider: 'ollama',
          reason: 'Local model, zero cost, sufficient for simple tasks',
        };
      }
      return {
        model: 'groq:llama-3.3-70b-versatile',
        provider: 'groq',
        reason: 'Free tier, good quality/cost ratio',
      };
    }

    // Alta prioridade em velocidade → Groq ou modelos pequenos
    if (task.priority === 'speed') {
      return {
        model: 'groq:llama-3.3-70b-versatile',
        provider: 'groq',
        reason: 'Fastest inference, sub-second responses',
        estimatedLatency: 500,
      };
    }

    // Código complexo → GPT-4 ou Claude
    if (task.category === 'code' && task.complexity === 'high') {
      return {
        model: 'openai:gpt-4-turbo',
        provider: 'openai',
        reason: 'Best for complex code generation and refactoring',
        estimatedCost: 0.003,
      };
    }

    // Código simples → GPT-3.5 ou Groq
    if (task.category === 'code' && task.complexity === 'low') {
      return {
        model: 'groq:llama-3.3-70b-versatile',
        provider: 'groq',
        reason: 'Fast and capable for simple code tasks',
      };
    }

    // Análise/creative → Claude (melhor em raciocínio)
    if (
      (task.category === 'analysis' || task.category === 'creative') &&
      task.complexity === 'high'
    ) {
      return {
        model: 'anthropic:claude-3-5-sonnet-20241022',
        provider: 'anthropic',
        reason: 'Excellent reasoning and creative capabilities',
        estimatedCost: 0.002,
      };
    }

    // Resumo/tradução → modelos rápidos
    if (task.category === 'summary' || task.category === 'translation') {
      return {
        model: 'openai:gpt-3.5-turbo',
        provider: 'openai',
        reason: 'Fast and cost-effective for simple tasks',
        estimatedCost: 0.0005,
      };
    }

    // Contexto grande → Claude ou GPT-4 Turbo (200k+ tokens)
    if (task.contextSize === 'large') {
      return {
        model: 'anthropic:claude-3-5-sonnet-20241022',
        provider: 'anthropic',
        reason: '200k context window, handles large inputs',
      };
    }

    // Default: GPT-4o-mini (boa qualidade, custo ok, rápido)
    return {
      model: 'openai:gpt-4o-mini',
      provider: 'openai',
      reason: 'Balanced performance, cost, and speed for general tasks',
      estimatedCost: 0.0001,
      estimatedLatency: 2000,
    };
  }

  /**
   * Sugere modelo automaticamente baseado no prompt
   */
  autoSelect(
    prompt: string,
    context?: string,
    preferences?: Partial<TaskType>,
  ): ModelRecommendation {
    const detected = this.analyzeTask(prompt, context);
    const task = { ...detected, ...preferences };
    return this.recommend(task);
  }

  /**
   * Compara modelos para uma tarefa
   */
  compareModels(task: TaskType): ModelRecommendation[] {
    const recommendations: ModelRecommendation[] = [];

    // Simula diferentes prioridades
    const priorities: TaskType['priority'][] = ['cost', 'speed', 'quality'];

    priorities.forEach((priority) => {
      const rec = this.recommend({ ...task, priority });
      recommendations.push(rec);
    });

    return recommendations;
  }
}

// Singleton
export const smartModelRouter = new SmartModelRouter();
