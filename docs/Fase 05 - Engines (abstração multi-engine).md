Você está implementando a camada de engines do Flow182.

Objetivo:
Criar sistema de adapters para múltiplas engines (web, 3d, gpu, unity, unreal).

Arquivos:
- /src/engines/types.ts
- /src/engines/*/adapter.ts

Requisitos:

1. Definir interface:

export interface EngineAdapter {
  generateProject(input: any): Promise<any>
  build(projectId: string): Promise<void>
  deploy(projectId: string): Promise<void>
}

2. Implementar:

- web adapter (Next.js)
- 3d adapter (A-Frame ou Three.js)
- gpu adapter (WebGPU placeholder)
- unity adapter (estrutura inicial)
- unreal adapter (estrutura inicial)

3. web adapter deve:
- gerar estrutura Next.js
- criar arquivos (pages, components)

4. outros adapters:
- apenas estrutura base (placeholder)

Regras:
- engines devem ser desacopladas
- seguir interface padrão
- não misturar lógica entre engines

Objetivo final:
Permitir que o sistema suporte múltiplos tipos de software.