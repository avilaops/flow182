import { describe, it, expect, beforeEach } from 'vitest';

import {
  registerTool,
  unregisterTool,
  listAllTools,
  listAllowedTools,
  _resetToolRegistry,
} from './mcp';
import type { ToolSpec } from './types';

const dbRead: ToolSpec = {
  name: 'db.read',
  description: 'Read row',
  parameters: {},
};

const calCreate: ToolSpec = {
  name: 'calendar.create',
  description: 'Create event',
  parameters: {},
};

describe('context/mcp', () => {
  beforeEach(() => _resetToolRegistry());

  it('register + listAllTools', () => {
    registerTool(dbRead);
    registerTool(calCreate);
    expect(listAllTools().map((t) => t.name).sort()).toEqual(['calendar.create', 'db.read']);
  });

  it('register duplicado lança', () => {
    registerTool(dbRead);
    expect(() => registerTool(dbRead)).toThrow(/already registered/);
  });

  it('unregisterTool remove', () => {
    registerTool(dbRead);
    unregisterTool('db.read');
    expect(listAllTools()).toEqual([]);
  });

  it('listAllowedTools com lista vazia retorna []', () => {
    registerTool(dbRead);
    expect(listAllowedTools([])).toEqual([]);
  });

  it('listAllowedTools filtra por allowlist', () => {
    registerTool(dbRead);
    registerTool(calCreate);
    const r = listAllowedTools(['db.read']);
    expect(r).toHaveLength(1);
    expect(r[0].name).toBe('db.read');
  });

  it('listAllowedTools ignora nomes não registrados', () => {
    registerTool(dbRead);
    const r = listAllowedTools(['db.read', 'inexistente']);
    expect(r.map((t) => t.name)).toEqual(['db.read']);
  });
});
