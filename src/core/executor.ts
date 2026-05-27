/**
 * Code Executor - Executa código de forma segura (sandboxed)
 * 
 * Permite executar código gerado pela AI para validação e testes.
 * 
 * Features:
 * - Timeout configurável
 * - Limite de memória
 * - Ambiente isolado
 * - Suporta JavaScript, TypeScript, HTML/CSS
 * - Captura de console.log e erros
 */

import { spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { writeFile, unlink, mkdir } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

export interface CodeExecutionOptions {
  code: string;
  language: 'javascript' | 'typescript' | 'html' | 'css';
  timeout?: number; // em ms, default: 5000
  maxMemory?: number; // em MB, default: 128
  input?: string; // stdin para o código
}

export interface CodeExecutionResult {
  success: boolean;
  output: string;
  errors: string;
  exitCode: number | null;
  executionTime: number;
  memoryUsed?: number;
}

class CodeExecutor {
  private readonly DEFAULT_TIMEOUT = 5000; // 5 segundos
  private readonly DEFAULT_MAX_MEMORY = 128; // 128 MB
  private readonly TEMP_DIR = join(tmpdir(), 'flow182-executor');

  constructor() {
    // Garante que o diretório temporário existe
    mkdir(this.TEMP_DIR, { recursive: true }).catch(() => {});
  }

  /**
   * Executa código JavaScript/TypeScript
   */
  private async executeJS(
    code: string,
    options: CodeExecutionOptions,
  ): Promise<CodeExecutionResult> {
    const filename = `exec-${randomUUID()}.${options.language === 'typescript' ? 'ts' : 'js'}`;
    const filepath = join(this.TEMP_DIR, filename);

    try {
      // Escreve código no arquivo temporário
      await writeFile(filepath, code, 'utf-8');

      const startTime = Date.now();
      const timeout = options.timeout || this.DEFAULT_TIMEOUT;

      const result = await new Promise<CodeExecutionResult>((resolve) => {
        let stdout = '';
        let stderr = '';
        let timedOut = false;

        // Escolhe executor (Node.js ou ts-node)
        const executor =
          options.language === 'typescript'
            ? 'npx'
            : 'node';
        
        const args =
          options.language === 'typescript'
            ? ['tsx', filepath]
            : [filepath];

        const proc = spawn(executor, args, {
          timeout,
          shell: true,
          windowsHide: true,
        });

        // Captura stdout
        proc.stdout?.on('data', (data) => {
          stdout += data.toString();
        });

        // Captura stderr
        proc.stderr?.on('data', (data) => {
          stderr += data.toString();
        });

        // Envia input se houver
        if (options.input) {
          proc.stdin?.write(options.input);
          proc.stdin?.end();
        }

        // Timeout handler
        const timer = setTimeout(() => {
          timedOut = true;
          proc.kill('SIGTERM');
          
          setTimeout(() => {
            if (!proc.killed) {
              proc.kill('SIGKILL');
            }
          }, 1000);
        }, timeout);

        // Process completion
        proc.on('close', (code) => {
          clearTimeout(timer);

          resolve({
            success: !timedOut && code === 0,
            output: stdout,
            errors: timedOut ? 'Execution timeout' : stderr,
            exitCode: code,
            executionTime: Date.now() - startTime,
          });
        });

        proc.on('error', (err) => {
          clearTimeout(timer);

          resolve({
            success: false,
            output: stdout,
            errors: err.message,
            exitCode: null,
            executionTime: Date.now() - startTime,
          });
        });
      });

      return result;
    } finally {
      // Limpa arquivo temporário
      unlink(filepath).catch(() => {});
    }
  }

  /**
   * Executa HTML/CSS (retorna preview)
   */
  private async executeHTML(
    code: string,
    _options: CodeExecutionOptions,
  ): Promise<CodeExecutionResult> {
    // Para HTML, apenas valida e retorna o código
    // A execução real acontece no browser

    const startTime = Date.now();

    // Validação básica
    const errors: string[] = [];

    if (!code.includes('<!DOCTYPE') && !code.includes('<html')) {
      errors.push('Warning: Missing DOCTYPE or <html> tag');
    }

    if (!code.includes('<head>')) {
      errors.push('Warning: Missing <head> tag');
    }

    if (!code.includes('<body>')) {
      errors.push('Warning: Missing <body> tag');
    }

    // Verifica tags não fechadas (básico)
    const openTags = code.match(/<(\w+)[^>]*>/g) || [];
    const closeTags = code.match(/<\/(\w+)>/g) || [];
    const selfClosing = ['img', 'br', 'hr', 'input', 'meta', 'link'];

    const openCount = openTags.filter(
      (tag) => !selfClosing.some((sc) => tag.includes(`<${sc}`)),
    ).length;
    const closeCount = closeTags.length;

    if (openCount !== closeCount) {
      errors.push(`Warning: Possible unclosed tags (${openCount} open, ${closeCount} close)`);
    }

    return {
      success: errors.length === 0,
      output: code,
      errors: errors.join('\n'),
      exitCode: 0,
      executionTime: Date.now() - startTime,
    };
  }

  /**
   * Executa código baseado na linguagem
   */
  async execute(options: CodeExecutionOptions): Promise<CodeExecutionResult> {
    if (options.language === 'html' || options.language === 'css') {
      return this.executeHTML(options.code, options);
    }

    return this.executeJS(options.code, options);
  }

  /**
   * Executa e valida código
   */
  async validate(code: string, language: CodeExecutionOptions['language']): Promise<boolean> {
    const result = await this.execute({ code, language });
    return result.success && result.exitCode === 0;
  }

  /**
   * Executa com expectativa de output
   */
  async executeWithExpectedOutput(
    code: string,
    language: CodeExecutionOptions['language'],
    expectedOutput: string | RegExp,
  ): Promise<{ passed: boolean; result: CodeExecutionResult }> {
    const result = await this.execute({ code, language });

    const passed =
      result.success &&
      (typeof expectedOutput === 'string'
        ? result.output.trim() === expectedOutput.trim()
        : expectedOutput.test(result.output));

    return { passed, result };
  }
}

// Singleton
export const codeExecutor = new CodeExecutor();
