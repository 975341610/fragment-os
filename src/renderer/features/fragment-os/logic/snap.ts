import type { Zone } from '../../../domain/fragment/types';

export const zoneAnchors: Record<Zone, { x: number; y: number; rotation: number }> = {
  收件区: { x: 116, y: 98, rotation: -2.2 },
  聚类区: { x: 1040, y: 160, rotation: 1.8 },
  归档区: { x: 1010, y: 510, rotation: -0.2 }
};

type Point = { x: number; y: number };

export function findSnapZone(point: Point, threshold: number): Zone | null {
  let best: { zone: Zone; distance: number } | null = null;

  for (const zone of Object.keys(zoneAnchors) as Zone[]) {
    const anchor = zoneAnchors[zone];
    const dx = point.x - anchor.x;
    const dy = point.y - anchor.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > threshold) continue;
    if (!best || distance < best.distance) {
      best = { zone, distance };
    }
  }

  if (!best) return null;
  return best.zone;
}
