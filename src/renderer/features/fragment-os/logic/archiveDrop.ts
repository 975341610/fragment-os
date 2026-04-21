type FolderAnchor = { id: string; x: number; y: number };

type Point = { x: number; y: number };

export function findFolderDropTarget(point: Point, folders: FolderAnchor[], threshold: number): string | null {
  let best: { id: string; distance: number } | null = null;

  for (const folder of folders) {
    const dx = point.x - folder.x;
    const dy = point.y - folder.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > threshold) continue;

    if (!best || distance < best.distance) {
      best = { id: folder.id, distance };
    }
  }

  return best?.id ?? null;
}
