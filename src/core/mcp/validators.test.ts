import { describe, it, expect } from 'vitest';
import { validateAction } from './validators';
import type { ActionInput } from './actions';

const baseUser = 1;

describe('validateAction', () => {
  it('aceita project.create com payload.name', () => {
    const r = validateAction({
      type: 'project.create',
      userId: baseUser,
      payload: { name: 'demo' },
    });
    expect(r.ok).toBe(true);
  });

  it('rejeita project.create sem name', () => {
    const r = validateAction({
      type: 'project.create',
      userId: baseUser,
      payload: {},
    });
    expect(r.ok).toBe(false);
  });

  it('exige projectId em project.read', () => {
    const r = validateAction({
      type: 'project.read',
      userId: baseUser,
      payload: {},
    });
    expect(r.ok).toBe(false);
  });

  it('aceita project.read com projectId', () => {
    const r = validateAction({
      type: 'project.read',
      userId: baseUser,
      projectId: 12,
      payload: {},
    });
    expect(r.ok).toBe(true);
  });

  it('file.create exige path + content', () => {
    const ok = validateAction({
      type: 'file.create',
      userId: baseUser,
      projectId: 1,
      payload: { path: 'a.ts', content: 'x' },
    });
    expect(ok.ok).toBe(true);

    const noPath = validateAction({
      type: 'file.create',
      userId: baseUser,
      projectId: 1,
      payload: { content: 'x' },
    });
    expect(noPath.ok).toBe(false);

    const noContent = validateAction({
      type: 'file.create',
      userId: baseUser,
      projectId: 1,
      payload: { path: 'a.ts' },
    });
    expect(noContent.ok).toBe(false);
  });

  it('github.create_pr exige repo+head+base+title', () => {
    const r = validateAction({
      type: 'github.create_pr',
      userId: baseUser,
      payload: { repo: 'a/b', head: 'x' },
    });
    expect(r.ok).toBe(false);

    const ok = validateAction({
      type: 'github.create_pr',
      userId: baseUser,
      payload: { repo: 'a/b', head: 'feat', base: 'main', title: 't' },
    });
    expect(ok.ok).toBe(true);
  });

  it('rejeita userId inválido', () => {
    const r = validateAction({
      type: 'project.create',
      userId: 0,
      payload: { name: 'x' },
    } as ActionInput);
    expect(r.ok).toBe(false);
  });
});
