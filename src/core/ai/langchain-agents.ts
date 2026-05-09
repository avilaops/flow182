/**
 * LangChain-style Agents - Simplified Version
 * 
 * NOTA: Implementação simplificada sem dependências avançadas do LangChain.
 * Usando apenas chat models do @/core/ai/langchain-models.
 */

import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { createAutoModel } from './langchain-models';
import { retrieveEnhanced } from './enhanced-rag';
import type { Tool } from '@langchain/core/tools';

// ============================================================================
// TYPES
// ============================================================================

export interface AgentConfig {
  model?: BaseChatModel;
  tools?: Tool[] | 'safe' | 'full' | 'advanced';
  systemPrompt?: string;
  enableMemory?: boolean;
  maxIterations?: number;
}

export interface RAGAgentConfig extends AgentConfig {
  projectId: number;
  ragMode?: 'semantic' | 'hybrid' | 'lexical';
  ragK?: number;
}

export interface AgentExecutor {
  invoke(input: { input: string }): Promise<{ output: string; intermediateSteps?: any[] }>;
}

// ============================================================================
// SIMPLE AGENT IMPLEMENTATION
// ============================================================================

/**
 * Cria Agent executor com configuração
 */
async function createAgent(config: AgentConfig): Promise<AgentExecutor> {
  const model = config.model || createAutoModel();
  const systemPrompt = config.systemPrompt || 'Você é um assistente útil.';
  
  return {
    async invoke(input: { input: string }) {
      try {
        console.log('[Agent] Input:', input.input?.substring(0, 50));
        
        const messages = [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: input.input },
        ];
        
        console.log('[Agent] Chamando model.invoke...');
        const response = await model.invoke(messages as any);
        console.log('[Agent] Resposta recebida, tipo:', typeof response);
        
        // Processar resposta do modelo
        let outputText = 'Sem resposta';
        if (typeof response === 'string') {
          outputText = response;
        } else if (response && typeof response === 'object') {
          // Pode ser ChatResult ou BaseMessage
          if ('generations' in response && response.generations?.[0]) {
            outputText = response.generations[0].text || response.generations[0].message?.content || 'Sem resposta';
          } else if ('content' in response) {
            outputText = String(response.content || 'Sem resposta');
          }
        }
        
        console.log('[Agent] Output:', outputText?.substring(0, 50));
        
        return {
          output: outputText,
          intermediateSteps: [],
        };
      } catch (error: any) {
        console.error('[Agent] Erro completo:', error);
        return {
          output: `Erro ao processar: ${error.message}`,
          intermediateSteps: [],
        };
      }
    }
  };
}

/**
 * Agent que usa RAG antes de processar cada query
 */
async function createRAGAgent(config: RAGAgentConfig): Promise<AgentExecutor> {
  const model = config.model || createAutoModel();
  const systemPrompt = config.systemPrompt || 'Você é um assistente que usa conhecimento do projeto para responder.';
  
  return {
    async invoke(input: { input: string }) {
      try {
        console.log('[RAGAgent] Input:', input.input?.substring(0, 50));
        
        // 1. Buscar contexto via RAG
        console.log('[RAGAgent] Buscando contexto via RAG...');
        const ragResults = await retrieveEnhanced(input.input, {
          projectId: config.projectId,
          k: config.ragK || 5,
          mode: config.ragMode || 'hybrid',
        });
        
        console.log('[RAGAgent] RAG retornou', ragResults.length, 'resultados');
        
        const context = ragResults
          .map((r, i) => `[${i + 1}] ${r.content}`)
          .join('\n\n');
        
        // 2. Montar prompt com contexto
        const messages = [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Contexto do projeto:\n${context}\n\nPergunta: ${input.input}`,
          },
        ];
        
        console.log('[RAGAgent] Chamando model.invoke...');
        const response = await model.invoke(messages as any);
        console.log('[RAGAgent] Resposta recebida, tipo:', typeof response);
        
        // Processar resposta do modelo
        let outputText = 'Sem resposta';
        if (typeof response === 'string') {
          outputText = response;
        } else if (response && typeof response === 'object') {
          if ('generations' in response && response.generations?.[0]) {
            outputText = response.generations[0].text || response.generations[0].message?.content || 'Sem resposta';
          } else if ('content' in response) {
            outputText = String(response.content || 'Sem resposta');
          }
        }
        
        return {
          output: outputText,
          intermediateSteps: [{ action: 'rag_search', result: ragResults.length + ' resultados' }],
        };
      } catch (error: any) {
        console.error('[RAGAgent] Erro:', error);
        return {
          output: `Erro ao processar: ${error.message}`,
          intermediateSteps: [],
        };
      }
    }
  };
}

// ============================================================================
// SPECIALIZED AGENTS
// ============================================================================

/**
 * Agent especializado em code review
 */
async function createCodeReviewAgent(
  projectId: number,
  options: Partial<RAGAgentConfig> = {}
): Promise<AgentExecutor> {
  return createRAGAgent({
    ...options,
    projectId,
    systemPrompt: `Você é um especialista em code review. Analise o código fornecido e dê feedback construtivo sobre:
    - Qualidade do código
    - Possíveis bugs
    - Melhorias de performance
    - Boas práticas
    - Segurança`,
  });
}

/**
 * Agent especializado em debugging
 */
async function createDebugAgent(
  projectId: number,
  options: Partial<RAGAgentConfig> = {}
): Promise<AgentExecutor> {
  return createRAGAgent({
    ...options,
    projectId,
    systemPrompt: `Você é um especialista em debugging. Ajude a identificar e resolver problemas:
    - Analise stack traces
    - Identifique causa raiz de erros
    - Sugira soluções práticas
    - Explique o que está acontecendo`,
  });
}

/**
 * Agent especializado em refactoring
 */
async function createRefactoringAgent(
  projectId: number,
  options: Partial<RAGAgentConfig> = {}
): Promise<AgentExecutor> {
  return createRAGAgent({
    ...options,
    projectId,
    systemPrompt: `Você é um especialista em refactoring. Ajude a melhorar código existente:
    - Remova duplicação
    - Melhore legibilidade
    - Otimize performance
    - Mantenha funcionalidade`,
  });
}

/**
 * Agent especializado em documentação
 */
async function createDocumentationAgent(
  projectId: number,
  options: Partial<RAGAgentConfig> = {}
): Promise<AgentExecutor> {
  return createRAGAgent({
    ...options,
    projectId,
    systemPrompt: `Você é um especialista em documentação técnica. Crie documentação clara e útil:
    - JSDoc para funções
    - README para projetos
    - Comentários explicativos
    - Exemplos de uso`,
  });
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
  createAgent,
  createRAGAgent,
  createCodeReviewAgent,
  createDebugAgent,
  createRefactoringAgent,
  createDocumentationAgent
};

export type { AgentConfig, RAGAgentConfig };
