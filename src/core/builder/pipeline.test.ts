import { describe, it, expect } from 'vitest';
import { classify, buildProjectTree, buildProjectTreeFromAnswers } from './pipeline';

describe('classify', () => {
  it('respeita project_type explícito', () => {
    const c = classify({ project_type: 'landing' });
    expect(c.templateId).toBe('landing');
  });

  it('default cai em saas quando não há sinais', () => {
    const c = classify({});
    expect(c.templateId).toBe('saas');
  });

  it('schema sempre tem ao menos uma tabela', () => {
    const c = classify({ project_type: 'saas' });
    expect(c.schema.tables.length).toBeGreaterThan(0);
    expect(typeof c.schema.sql).toBe('string');
  });
});

describe('buildProjectTree', () => {
  it('produz uma árvore com >=1 arquivo para template conhecido', () => {
    const tree = buildProjectTree({
      templateId: 'saas',
      blockIds: [],
      vars: { name: 'demo', slug: 'demo', purpose: 'x' },
      schemaSql: null,
    });
    expect(tree.files.length).toBeGreaterThan(0);
    for (const f of tree.files) {
      expect(typeof f.path).toBe('string');
      expect(f.path.length).toBeGreaterThan(0);
      expect(typeof f.content).toBe('string');
    }
  });

  it('inclui db/schema.sql quando schemaSql é informado', () => {
    const tree = buildProjectTree({
      templateId: 'saas',
      blockIds: [],
      vars: { name: 'demo', slug: 'demo', purpose: 'x' },
      schemaSql: 'CREATE TABLE foo();',
    });
    const schemaFile = tree.files.find((f) => f.path === 'db/schema.sql');
    expect(schemaFile?.content).toContain('CREATE TABLE foo');
  });
});

describe('buildProjectTreeFromAnswers', () => {
  it('integra classify+buildTree end-to-end', () => {
    const tree = buildProjectTreeFromAnswers({ project_type: 'landing' });
    expect(tree.files.length).toBeGreaterThan(0);
  });
});
