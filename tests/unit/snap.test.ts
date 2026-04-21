import { describe, expect, test } from 'vitest';
import { findSnapZone, zoneAnchors } from '../../src/renderer/features/fragment-os/logic/snap';

describe('snap logic', () => {
  test('returns nearest zone when within threshold', () => {
    const zone = findSnapZone({ x: zoneAnchors['归档区'].x + 20, y: zoneAnchors['归档区'].y + 10 }, 120);
    expect(zone).toBe('归档区');
  });

  test('returns null when outside threshold', () => {
    const zone = findSnapZone({ x: 10, y: 10 }, 50);
    expect(zone).toBeNull();
  });
});
