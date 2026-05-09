/**
 * API Endpoint: /api/v1/ai/agent
 * 
 * Endpoint para executar LangChain Agents
 * - Code review
 * - Debugging
 * - Refactoring
 * - Documentation
 * - Custom agent
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  createAgent,
  createRAGAgent,
  createCodeReviewAgent,
  createDebugAgent,
  createRefactoringAgent,
  createDocumentationAgent
} from '@/core/ai/langchain-agents';

// ============================================================================
// POST /api/v1/ai/agent
// ============================================================================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validar campos obrigatórios
    const {
      agentType = 'general',
      task,
      projectId,
      userId,
      options = {}
    } = body;

    if (!task) {
      return NextResponse.json(
        { error: 'task is required' },
        { status: 400 }
      );
    }

    if (!projectId || !userId) {
      return NextResponse.json(
        { error: 'projectId and userId are required' },
        { status: 400 }
      );
    }

    // Criar agent baseado no tipo
    let agent;
    
    switch (agentType) {
      case 'code_review':
        agent = await createCodeReviewAgent(projectId);
        break;
      
      case 'debug':
        agent = await createDebugAgent(projectId);
        break;
      
      case 'refactor':
        agent = await createRefactoringAgent(projectId);
        break;
      
      case 'documentation':
        agent = await createDocumentationAgent(projectId);
        break;
      
      case 'rag':
        agent = await createRAGAgent({
          projectId,
          ragMode: options.ragMode || 'hybrid',
          ragK: options.ragK || 5,
        });
        break;
      
      case 'general':
      default:
        agent = await createAgent({
          systemPrompt: options.systemPrompt,
        });
    }

    // Executar agent
    const startTime = Date.now();
    const result = await agent.invoke({ input: task });
    const duration = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      result: {
        output: result.output,
        intermediateSteps: result.intermediateSteps || [],
        metadata: {
          agentType,
          duration: `${(duration / 1000).toFixed(2)}s`,
          projectId,
          userId
        }
      }
    });

  } catch (error) {
    console.error('[Agent API] Error:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

// ============================================================================
// GET /api/v1/ai/agent - Lista tipos disponíveis
// ============================================================================

export async function GET() {
  return NextResponse.json({
    success: true,
    agentTypes: [
      {
        id: 'general',
        name: 'General Agent',
        description: 'Agent versátil para tarefas gerais',
        tools: ['read_file', 'search_code']
      },
      {
        id: 'code_review',
        name: 'Code Review Agent',
        description: 'Analisa código e sugere melhorias',
        tools: ['read_file', 'search_code']
      },
      {
        id: 'debug',
        name: 'Debug Agent',
        description: 'Ajuda a encontrar e corrigir bugs',
        tools: ['read_file', 'search_code', 'edit_file']
      },
      {
        id: 'refactor',
        name: 'Refactoring Agent',
        description: 'Refatora código mantendo funcionalidade',
        tools: ['read_file', 'edit_file', 'search_code', 'run_command']
      },
      {
        id: 'documentation',
        name: 'Documentation Agent',
        description: 'Gera e atualiza documentação',
        tools: ['read_file', 'edit_file', 'create_file']
      },
      {
        id: 'rag',
        name: 'RAG-Enhanced Agent',
        description: 'Agent com busca semântica de contexto',
        tools: ['read_file', 'search_code'],
        features: ['semantic_search', 'hybrid_search']
      }
    ],
    examples: {
      code_review: {
        agentType: 'code_review',
        task: 'Review the file src/app/page.tsx and suggest improvements',
        projectId: 1,
        userId: 1
      },
      debug: {
        agentType: 'debug',
        task: 'Find why the login form is not working',
        projectId: 1,
        userId: 1
      },
      rag: {
        agentType: 'rag',
        task: 'How do I implement authentication in this project?',
        projectId: 1,
        userId: 1,
        options: {
          ragOptions: {
            hybridSearch: true,
            topK: 5
          }
        }
      }
    }
  });
}
