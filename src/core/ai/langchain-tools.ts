/**
 * MCP Tools for LangChain - Agent Capabilities
 * 
 * Ferramentas que permitem LangChain Agents executarem
 * ações do Flow182 (criar arquivos, rodar comandos, etc)
 */

import { Tool } from '@langchain/core/tools';
import { executeAction } from '@/core/mcp/executor';
import type { ActionInput } from '@/core/mcp/actions';

// ============================================================================
// BASE MCP TOOL
// ============================================================================

abstract class BaseMCPTool extends Tool {
  protected async executeMCPAction(
    type: string,
    input: Record<string, unknown>,
    projectId: number,
    userId: number
  ): Promise<string> {
    try {
      const actionInput: ActionInput = {
        type: type as ActionInput['type'],
        payload: input,
        projectId,
        userId
      };

      const result = await executeAction(actionInput);

      if (result.ok) {
        return JSON.stringify(result.data, null, 2);
      } else {
        return `Error: ${result.error}`;
      }
    } catch (error) {
      return `Error: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }
  }
}

// ============================================================================
// FILE TOOLS
// ============================================================================

/**
 * Tool para criar arquivos
 */
export class CreateFileTool extends BaseMCPTool {
  name = 'create_file';
  description = `Cria um novo arquivo no projeto. 
  Input: JSON com { path: string, content: string, projectId: number, userId: number }`;

  constructor() {
    super();
  }

  async _call(input: string): Promise<string> {
    const parsed = JSON.parse(input);
    return this.executeMCPAction(
      'file.create',
      { path: parsed.path, content: parsed.content },
      parsed.projectId,
      parsed.userId
    );
  }
}

/**
 * Tool para ler arquivos
 */
export class ReadFileTool extends BaseMCPTool {
  name = 'read_file';
  description = `Lê conteúdo de um arquivo do projeto.
  Input: JSON com { path: string, projectId: number, userId: number }`;

  constructor() {
    super();
  }

  async _call(input: string): Promise<string> {
    const parsed = JSON.parse(input);
    return this.executeMCPAction(
      'project.read',
      { path: parsed.path },
      parsed.projectId,
      parsed.userId
    );
  }
}

/**
 * Tool para editar arquivos
 */
export class EditFileTool extends BaseMCPTool {
  name = 'edit_file';
  description = `Edita um arquivo existente.
  Input: JSON com { path: string, content: string, projectId: number, userId: number }`;

  constructor() {
    super();
  }

  async _call(input: string): Promise<string> {
    const parsed = JSON.parse(input);
    return this.executeMCPAction(
      'file.update',
      { path: parsed.path, content: parsed.content },
      parsed.projectId,
      parsed.userId
    );
  }
}

// ============================================================================
// COMMAND EXECUTION TOOLS
// ============================================================================

/**
 * Tool para executar comandos
 */
export class RunCommandTool extends BaseMCPTool {
  name = 'run_command';
  description = `Executa um comando shell no projeto.
  Input: JSON com { command: string, projectId: number, userId: number }`;

  constructor() {
    super();
  }

  async _call(input: string): Promise<string> {
    const parsed = JSON.parse(input);
    return this.executeMCPAction(
      'project.build',
      { command: parsed.command },
      parsed.projectId,
      parsed.userId
    );
  }
}

// ============================================================================
// SEARCH TOOLS
// ============================================================================

/**
 * Tool para buscar no código
 */
export class SearchCodeTool extends BaseMCPTool {
  name = 'search_code';
  description = `Busca por texto no código do projeto.
  Input: JSON com { query: string, projectId: number, userId: number }`;

  constructor() {
    super();
  }

  async _call(input: string): Promise<string> {
    const parsed = JSON.parse(input);
    // Usar RAG search
    const { retrieve } = await import('@/core/rag');
    const docs = await retrieve({
      text: parsed.query,
      projectId: parsed.projectId,
      userId: parsed.userId,
      topK: 5
    });

    if (docs.length === 0) {
      return 'Nenhum resultado encontrado.';
    }

    return docs.map(doc => 
      `[${doc.source}] ${doc.title}\n${doc.excerpt}`
    ).join('\n\n---\n\n');
  }
}

// ============================================================================
// TOOL FACTORY
// ============================================================================

export interface MCPToolsOptions {
  projectId: number;
  userId: number;
  allowedActions?: string[];
}

/**
 * Cria conjunto de ferramentas MCP para um Agent
 */
export function createMCPTools(options: MCPToolsOptions): Tool[] {
  const tools: Tool[] = [];

  const allTools = {
    create_file: CreateFileTool,
    read_file: ReadFileTool,
    edit_file: EditFileTool,
    run_command: RunCommandTool,
    search_code: SearchCodeTool
  };

  const allowed = options.allowedActions || Object.keys(allTools);

  for (const [name, ToolClass] of Object.entries(allTools)) {
    if (allowed.includes(name)) {
      tools.push(new ToolClass());
    }
  }

  return tools;
}

// ============================================================================
// SIMPLE WRAPPERS (para facilitar uso)
// ============================================================================

/**
 * Cria toolset básico (sem comandos perigosos)
 */
export function createSafeToolset(projectId: number, userId: number): Tool[] {
  return createMCPTools({
    projectId,
    userId,
    allowedActions: ['read_file', 'search_code']
  });
}

/**
 * Cria toolset completo (incluindo criação e edição)
 */
export function createFullToolset(projectId: number, userId: number): Tool[] {
  return createMCPTools({
    projectId,
    userId,
    allowedActions: ['create_file', 'read_file', 'edit_file', 'search_code']
  });
}

/**
 * Cria toolset avançado (incluindo execução de comandos)
 */
export function createAdvancedToolset(projectId: number, userId: number): Tool[] {
  return createMCPTools({
    projectId,
    userId
    // Permite todas as ações
  });
}
