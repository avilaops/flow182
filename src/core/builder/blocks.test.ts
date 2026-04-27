import { describe, it, expect } from 'vitest';
import { listBlocks, getBlock, BLOCKS } from './blocks';

describe('blocks registry', () => {
  it('contém pelo menos navbar e sidebar', () => {
    expect(getBlock('navbar')).not.toBeNull();
    expect(getBlock('sidebar')).not.toBeNull();
  });

  it('listBlocks retorna todos sem filtro', () => {
    const all = listBlocks();
    expect(all.length).toBe(Object.keys(BLOCKS).length);
  });

  it('listBlocks filtra por categoria', () => {
    const ui = listBlocks('ui');
    expect(ui.every((b) => b.category === 'ui')).toBe(true);
    expect(ui.length).toBeGreaterThan(0);
  });

  it('getBlock(unknown) devolve null', () => {
    expect(getBlock('does-not-exist')).toBeNull();
  });
});
