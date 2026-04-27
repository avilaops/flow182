import 'server-only';

/**
 * errors.ts — Phase 03 (Services Layer)
 *
 * Hierarquia de erros tipados levantados pela camada de serviços
 * (`src/lib/services/*`). Routes interceptam `BaseAppError` e mapeiam
 * para a resposta HTTP usando `apiFail(err.message, err.status, { code: err.code })`.
 *
 * Não use estes erros para fluxos de validação de UI dentro de blocos
 * "do usuário" — para isso, retorne resultados normais. São para erros
 * que devem virar HTTP-status sem o handler precisar inspecionar instâncias
 * diferentes.
 */

export class BaseAppError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.status = status;
  }
}

export class NotFoundError extends BaseAppError {
  constructor(message: string = 'not found') {
    super('NOT_FOUND', message, 404);
  }
}

export class ValidationError extends BaseAppError {
  constructor(message: string = 'invalid input') {
    super('VALIDATION', message, 400);
  }
}

export class ForbiddenError extends BaseAppError {
  constructor(message: string = 'forbidden') {
    super('FORBIDDEN', message, 403);
  }
}

export class RateLimitedError extends BaseAppError {
  constructor(message: string = 'too many requests') {
    super('RATE_LIMITED', message, 429);
  }
}

export class ConflictError extends BaseAppError {
  constructor(message: string = 'conflict') {
    super('CONFLICT', message, 409);
  }
}

export class UpstreamError extends BaseAppError {
  constructor(message: string = 'upstream unavailable', status: number = 503) {
    super('UPSTREAM', message, status);
  }
}
