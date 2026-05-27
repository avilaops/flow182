/**
 * LangChain-style Chains - Simplified Version
 * 
 * NOTA: Implementação simplificada usando apenas chat models.
 */

import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { createAutoModel } from './langchain-models';
import { retrieveEnhanced } from './enhanced-rag';

// ============================================================================
// SIMPLE CHAIN IMPLEMENTATIONS
// ============================================================================

export interface ConversationalChainOptions {
  model?: BaseChatModel;
  systemPrompt?: string;
}

/**
 * Chain conversacional simples
 */
function createConversationalChain(options: ConversationalChainOptions = {}) {
  const model = options.model || createAutoModel();
  const systemPrompt = options.systemPrompt || 'Você é um assistente conversacional útil.';
  
  return {
    async call(input: { input: string }): Promise<{ text: string }> {
      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: input.input },
      ];
      
      const response = await model.invoke(messages as any);
      return {
        text: typeof response === 'string' ? response : response.content?.toString() || 'Sem resposta',
      };
    }
  };
}

export interface RAGChainOptions extends ConversationalChainOptions {
  projectId: number;
  ragK?: number;
}

/**
 * Chain que usa RAG para responder
 */
function createRagChain(options: RAGChainOptions) {
  const model = options.model || createAutoModel();
  const systemPrompt = options.systemPrompt || 'Você responde usando o contexto fornecido.';
  
  return {
    async call(input: { input: string; projectId?: number }): Promise<{ text: string }> {
      const projectId = input.projectId || options.projectId;
      
      // Buscar contexto
      const ragResults = await retrieveEnhanced(input.input, {
        projectId,
        k: options.ragK || 5,
      });
      
      const context = ragResults
        .map((r, i) => `[${i + 1}] ${r.content}`)
        .join('\n\n');
      
      // Gerar resposta
      const messages = [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Contexto:\n${context}\n\nPergunta: ${input.input}`,
        },
      ];
      
      const response = await model.invoke(messages as any);
      return {
        text: typeof response === 'string' ? response : response.content?.toString() || 'Sem resposta',
      };
    }
  };
}

export interface CodeGenerationOptions extends ConversationalChainOptions {
  language?: string;
}

/**
 * Chain especializada em geração de código
 */
function createCodeGenerationChain(options: CodeGenerationOptions = {}) {
  const model = options.model || createAutoModel();
  const language = options.language || 'TypeScript';
  const systemPrompt = options.systemPrompt || 
    `Você é um especialista em geração de código ${language}. Gere código limpo, bem estruturado e documentado.`;
  
  return {
    async call(input: { input: string }): Promise<{ text: string }> {
      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: input.input },
      ];
      
      const response = await model.invoke(messages as any);
      return {
        text: typeof response === 'string' ? response : response.content?.toString() || 'Sem resposta',
      };
    }
  };
}

export interface DocumentAnalysisOptions extends ConversationalChainOptions {
  documentType?: string;
}

/**
 * Chain para análise de documentos/textos
 */
function createDocumentAnalysisChain(options: DocumentAnalysisOptions = {}) {
  const model = options.model || createAutoModel();
  const systemPrompt = options.systemPrompt || 
    `Você é um especialista em análise de documentos. Extraia insights, resuma e responda perguntas sobre o texto fornecido.`;
  
  return {
    async call(input: { input: string; document?: string }): Promise<{ text: string }> {
      const prompt = input.document
        ? `Documento:\n${input.document}\n\nAnálise solicitada: ${input.input}`
        : input.input;
      
      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ];
      
      const response = await model.invoke(messages as any);
      return {
        text: typeof response === 'string' ? response : response.content?.toString() || 'Sem resposta',
      };
    }
  };
}

export interface ReasoningChainOptions extends ConversationalChainOptions {
  steps?: number;
}

/**
 * Chain que quebra problemas complexos em etapas
 */
function createReasoningChain(options: ReasoningChainOptions = {}) {
  const model = options.model || createAutoModel();
  const systemPrompt = options.systemPrompt || 
    `Você é um especialista em resolver problemas complexos. Divida o problema em etapas menores e resolva cada uma.`;
  
  return {
    async call(input: { input: string }): Promise<{ text: string }> {
      const messages = [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Problema: ${input.input}\n\nPor favor, divida em etapas e resolva cada uma.`,
        },
      ];
      
      const response = await model.invoke(messages as any);
      return {
        text: typeof response === 'string' ? response : response.content?.toString() || 'Sem resposta',
      };
    }
  };
}

export interface CustomChainOptions extends ConversationalChainOptions {
  template?: string;
}

/**
 * Factory para criar chains customizadas
 */
function createCustomChain(options: CustomChainOptions) {
  const model = options.model || createAutoModel();
  const systemPrompt = options.systemPrompt || 'Você é um assistente útil.';
  
  return {
    async call(input: { [key: string]: any }): Promise<{ text: string }> {
      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: JSON.stringify(input) },
      ];
      
      const response = await model.invoke(messages as any);
      return {
        text: typeof response === 'string' ? response : response.content?.toString() || 'Sem resposta',
      };
    }
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
  createConversationalChain,
  createRagChain,
  createCodeGenerationChain,
  createDocumentAnalysisChain,
  createReasoningChain,
  createCustomChain
};
