import { describe, expect, test } from 'vitest';
import { findFolderDropTarget } from '../../src/renderer/features/fragment-os/logic/archiveDrop';

describe('findFolderDropTarget', () => {
  const folders = [
    { id: 'f1', x: 100, y: 100 },
    { id: 'f2', x: 400, y: 400 }
  ];

  test('finds closest folder within threshold', () => {
    const target = findFolderDropTarget({ x: 120, y: 110 }, folders, 120);
    expect(target).toBe('f1');
  });

  test('returns null when no folder in threshold', () => {
    const target = findFolderDropTarget({ x: 900, y: 900 }, folders, 100);
    expect(target).toBeNull();
  });
});
