/**
 * Security Layer (stub) — calcula escopo + tools permitidas por request.
 *
 * Conforme `docs/AI/CONTEXT_BUILDER.md` §5 e §8: o modelo NUNCA decide
 * permissões. Esta camada é a única porta de autorização do contexto.
 *
 * Stub determinístico: serve para B2 (skeleton) e B3 substitui por
 * resolver real (RBAC + multi-tenant). Contrato é estável.
 */

import type { AIRequest } from '../layer/types';
import type { Scope, SecurityResolution } from './types';

export interface SecurityResolver {
  resolve(req: AIRequest): Promise<SecurityResolution>;
}

/**
 * Resolver default — regras conservadoras:
 * - Sempre inclui `public`.
 * - Inclui `app:{req.app}` para isolamento por aplicação.
 * - Inclui `user:{userId}` quando o request tem userId.
 * - `allowedTools` começa **vazio** — Fase B3/03 popula via registry MCP + RBAC.
 */
export class DefaultSecurityResolver implements SecurityResolver {
  async resolve(req: AIRequest): Promise<SecurityResolution> {
    const scopes: Scope[] = ['public', `app:${req.app}` as Scope];
    if (req.userId) scopes.push(`user:${req.userId}` as Scope);

    return {
      allowedScopes: scopes,
      allowedTools: [],
      reasons: ['default-resolver:public+app+user'],
    };
  }
}

let active: SecurityResolver = new DefaultSecurityResolver();

/** Substitui o resolver ativo (apps internos, testes, RBAC real). */
export function setSecurityResolver(resolver: SecurityResolver): void {
  active = resolver;
}

/** Restaura o resolver default (testes). */
export function _resetSecurityResolver(): void {
  active = new DefaultSecurityResolver();
}

/** Resolve o request usando o resolver ativo. */
export function resolveSecurity(req: AIRequest): Promise<SecurityResolution> {
  return active.resolve(req);
}
