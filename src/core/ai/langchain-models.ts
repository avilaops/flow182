/**
 * LangChain Integration - Multi-Provider LLM Wrapper
 * 
 * Integra os provedores de IA do Flow182 com LangChain,
 * permitindo usar chains, agents e ferramentas.
 */

import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { BaseMessage, AIMessage, HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ChatResult, ChatGeneration } from '@langchain/core/outputs';
import { CallbackManagerForLLMRun } from '@langchain/core/callbacks/manager';
import {
  generateWithOllama,
  generateWithGroq,
  generateWithGemini,
  generateCodeWithDeepSeek
} from '@/core/ai/multi-provider';

// ============================================================================
// FLOW182 CHAT MODEL - Wrapper LangChain
// ============================================================================

export interface Flow182ChatModelParams {
  provider?: 'ollama' | 'groq' | 'gemini' | 'deepseek' | 'auto';
  temperature?: number;
  maxTokens?: number;
  modelName?: string;
}

/**
 * Chat Model customizado que usa os provedores do Flow182
 */
export class Flow182ChatModel extends BaseChatModel {
  provider: 'ollama' | 'groq' | 'gemini' | 'deepseek' | 'auto';
  temperature: number;
  maxTokens: number;
  modelName: string;

  constructor(params: Flow182ChatModelParams = {}) {
    super({});
    this.provider = params.provider || 'auto';
    this.temperature = params.temperature ?? 0.7;
    this.maxTokens = params.maxTokens ?? 2048;
    this.modelName = params.modelName || 'flow182-auto';
  }

  _llmType(): string {
    return 'flow182-chat';
  }

  /**
   * Converte mensagens LangChain para prompt simples
   */
  private messagesToPrompt(messages: BaseMessage[]): string {
    const parts: string[] = [];
    
    for (const message of messages) {
      if (message instanceof SystemMessage) {
        parts.push(`SYSTEM: ${message.content}`);
      } else if (message instanceof HumanMessage) {
        parts.push(`USER: ${message.content}`);
      } else if (message instanceof AIMessage) {
        parts.push(`ASSISTANT: ${message.content}`);
      }
    }

    return parts.join('\n\n');
  }

  /**
   * Gera resposta usando provedor configurado
   */
  async _generate(
    messages: BaseMessage[],
    options?: { stop?: string[] },
    runManager?: CallbackManagerForLLMRun
  ): Promise<ChatResult> {
    const prompt = this.messagesToPrompt(messages);
    
    console.log('[Flow182ChatModel] Provider:', this.provider);
    console.log('[Flow182ChatModel] Prompt length:', prompt.length);
    
    let responseText: string;

    try {
      // Selecionar provedor
      switch (this.provider) {
        case 'ollama':
          console.log('[Flow182ChatModel] Chamando Ollama...');
          responseText = await generateWithOllama(prompt);
          console.log('[Flow182ChatModel] Resposta Ollama recebida:', responseText?.substring(0, 100));
          break;
        case 'groq':
          responseText = await generateWithGroq(prompt);
          break;
        case 'gemini':
          responseText = await generateWithGemini(prompt);
          break;
        case 'deepseek':
          responseText = await generateCodeWithDeepSeek(prompt);
          break;
        case 'auto':
        default:
          // Fallback: tentar Ollama primeiro
          try {
            responseText = await generateWithOllama(prompt);
          } catch {
            try {
              responseText = await generateWithGroq(prompt);
            } catch {
              responseText = await generateWithGemini(prompt);
            }
          }
      }

      const generation: ChatGeneration = {
        text: responseText,
        message: new AIMessage(responseText)
      };

      return {
        generations: [generation],
        llmOutput: {
          provider: this.provider,
          tokenUsage: {
            totalTokens: responseText.length
          }
        }
      };

    } catch (error) {
      throw new Error(
        `Flow182ChatModel error: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }
}

// ============================================================================
// FACTORY FUNCTIONS
// ============================================================================

/**
 * Cria modelo LangChain usando Ollama (local)
 */
export function createOllamaModel(temperature = 0.7): Flow182ChatModel {
  return new Flow182ChatModel({
    provider: 'ollama',
    temperature,
    modelName: 'llama3.2:1b'
  });
}

/**
 * Cria modelo LangChain usando Groq (rápido)
 */
export function createGroqModel(temperature = 0.7): Flow182ChatModel {
  return new Flow182ChatModel({
    provider: 'groq',
    temperature,
    modelName: 'llama-3.3-70b-versatile'
  });
}

/**
 * Cria modelo LangChain usando Gemini (multimodal)
 */
export function createGeminiModel(temperature = 0.7): Flow182ChatModel {
  return new Flow182ChatModel({
    provider: 'gemini',
    temperature,
    modelName: 'gemini-1.5-flash'
  });
}

/**
 * Cria modelo LangChain com auto-fallback
 */
export function createAutoModel(temperature = 0.7): Flow182ChatModel {
  return new Flow182ChatModel({
    provider: 'auto',
    temperature
  });
}
