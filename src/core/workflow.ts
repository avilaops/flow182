/**
 * Workflow Automation - Sistema de pipelines para geração automatizada
 * 
 * Permite criar workflows complexos que combinam:
 * - AI generation (templates, components, código)
 * - Code execution (validação)
 * - Storage (salvar em banco)
 * - Deployment (publicar)
 * 
 * Exemplo de workflow:
 * 1. Gerar template (AI)
 * 2. Validar HTML (executor)
 * 3. Gerar componentes (AI)
 * 4. Validar TypeScript (executor)
 * 5. Salvar projeto (DB)
 * 6. Deploy (servidor)
 */

import { ai } from './ai';
import { templateGenerator } from './builder/template-generator';
import { componentLibrary } from './builder/component-library';
import { codeExecutor } from './executor';
import type { TemplateGenerationRequest, GeneratedTemplate } from './builder/template-generator';
import type { ComponentSpec, GeneratedComponent } from './builder/component-library';

export type WorkflowStepType =
  | 'ai-complete'
  | 'generate-template'
  | 'generate-component'
  | 'execute-code'
  | 'validate-code'
  | 'save-project'
  | 'custom';

export interface WorkflowStep {
  id: string;
  type: WorkflowStepType;
  name: string;
  config: Record<string, any>;
  condition?: (context: WorkflowContext) => boolean;
  retries?: number;
}

export interface WorkflowContext {
  inputs: Record<string, any>;
  outputs: Record<string, any>;
  errors: Array<{ stepId: string; error: string }>;
  metadata: {
    startedAt: number;
    completedAt?: number;
    duration?: number;
  };
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description?: string;
  steps: WorkflowStep[];
}

export interface WorkflowExecutionResult {
  success: boolean;
  context: WorkflowContext;
  completedSteps: string[];
  failedStep?: string;
}

class WorkflowEngine {
  /**
   * Executa um passo do workflow
   */
  private async executeStep(
    step: WorkflowStep,
    context: WorkflowContext,
  ): Promise<any> {
    console.log(`[Workflow] Executing step: ${step.name} (${step.type})`);

    switch (step.type) {
      case 'ai-complete': {
        const result = await ai.complete({
          model: step.config.model || process.env.OLLAMA_MODEL || 'ollama:gemma3:4b',
          messages: step.config.messages,
          temperature: step.config.temperature,
          maxTokens: step.config.maxTokens,
        });
        return result;
      }

      case 'generate-template': {
        const request: TemplateGenerationRequest = {
          name: step.config.name || 'Generated Template',
          description: step.config.description || '',
          category: step.config.category || 'custom',
          features: step.config.features || [],
          style: step.config.style,
          targetAudience: step.config.targetAudience,
        };
        const template = await templateGenerator.generate(request);
        return template;
      }

      case 'generate-component': {
        const spec: ComponentSpec = {
          name: step.config.name || 'GeneratedComponent',
          description: step.config.description || '',
          category: step.config.category || 'custom',
          props: step.config.props,
          examples: step.config.examples,
        };
        const component = await componentLibrary.generate(spec);
        return component;
      }

      case 'execute-code': {
        const result = await codeExecutor.execute({
          code: step.config.code,
          language: step.config.language || 'javascript',
          timeout: step.config.timeout,
          maxMemory: step.config.maxMemory,
          input: step.config.input,
        });
        return result;
      }

      case 'validate-code': {
        const isValid = await codeExecutor.validate(
          step.config.code,
          step.config.language || 'javascript',
        );
        return { valid: isValid };
      }

      case 'custom': {
        // Permite executar função customizada
        if (typeof step.config.executor === 'function') {
          return await step.config.executor(context);
        }
        throw new Error(`Custom step ${step.id} has no executor function`);
      }

      default:
        throw new Error(`Unknown step type: ${step.type}`);
    }
  }

  /**
   * Executa um workflow completo
   */
  async execute(
    workflow: WorkflowDefinition,
    inputs: Record<string, any> = {},
  ): Promise<WorkflowExecutionResult> {
    const context: WorkflowContext = {
      inputs,
      outputs: {},
      errors: [],
      metadata: {
        startedAt: Date.now(),
      },
    };

    const completedSteps: string[] = [];
    let failedStep: string | undefined;

    try {
      for (const step of workflow.steps) {
        // Verifica condição (se houver)
        if (step.condition && !step.condition(context)) {
          console.log(`[Workflow] Skipping step ${step.name} (condition not met)`);
          continue;
        }

        const maxRetries = step.retries || 0;
        let lastError: Error | null = null;

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          try {
            const result = await this.executeStep(step, context);
            context.outputs[step.id] = result;
            completedSteps.push(step.id);
            lastError = null;
            break; // Sucesso, sai do loop de retry
          } catch (err: any) {
            lastError = err;
            console.error(
              `[Workflow] Step ${step.name} failed (attempt ${attempt + 1}/${maxRetries + 1}):`,
              err.message,
            );

            if (attempt < maxRetries) {
              // Aguarda antes de tentar novamente (exponential backoff)
              await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, attempt)));
            }
          }
        }

        // Se ainda há erro após todos os retries
        if (lastError) {
          context.errors.push({
            stepId: step.id,
            error: lastError.message,
          });
          failedStep = step.id;
          break;
        }
      }

      context.metadata.completedAt = Date.now();
      context.metadata.duration = context.metadata.completedAt - context.metadata.startedAt;

      return {
        success: !failedStep,
        context,
        completedSteps,
        failedStep,
      };
    } catch (err: any) {
      context.errors.push({
        stepId: 'workflow',
        error: err.message,
      });

      context.metadata.completedAt = Date.now();
      context.metadata.duration = context.metadata.completedAt - context.metadata.startedAt;

      return {
        success: false,
        context,
        completedSteps,
        failedStep: 'workflow',
      };
    }
  }

  /**
   * Workflows predefinidos
   */

  /**
   * Workflow: Gerar projeto completo (template + componentes)
   */
  async generateFullProject(spec: {
    name: string;
    description: string;
    features: string[];
    componentCount?: number;
  }): Promise<WorkflowExecutionResult> {
    const workflow: WorkflowDefinition = {
      id: 'generate-full-project',
      name: 'Generate Full Project',
      description: 'Generates template and components for a complete project',
      steps: [
        {
          id: 'generate-template',
          type: 'generate-template',
          name: 'Generate Main Template',
          config: {
            name: spec.name,
            description: spec.description,
            category: 'custom',
            features: spec.features,
          },
        },
        {
          id: 'validate-template',
          type: 'validate-code',
          name: 'Validate Template HTML',
          config: {
            code: '${outputs["generate-template"].html}',
            language: 'html',
          },
          condition: (ctx) => !!ctx.outputs['generate-template'],
        },
        // Gera componentes dinamicamente
        ...Array.from({ length: spec.componentCount || 3 }, (_, i) => ({
          id: `generate-component-${i}`,
          type: 'generate-component' as const,
          name: `Generate Component ${i + 1}`,
          config: {
            name: `Component${i + 1}`,
            description: `Generated component ${i + 1} for ${spec.name}`,
            category: 'custom' as const,
          },
        })),
      ],
    };

    return this.execute(workflow, spec);
  }
}

// Singleton
export const workflowEngine = new WorkflowEngine();
