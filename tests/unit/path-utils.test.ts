import { describe, expect, test } from 'vitest';
import { createRuntimeDir } from '../../src/main/pathUtils';

describe('pathUtils', () => {
  test('createRuntimeDir resolves directory from import meta url', () => {
    const dir = createRuntimeDir('file:///C:/AI/x/dist-electron/main.js');
    expect(dir.replace(/\\/g, '/')).toBe('C:/AI/x/dist-electron');
  });
});
