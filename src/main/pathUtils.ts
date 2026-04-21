import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function createRuntimeDir(importMetaUrl: string) {
  return path.dirname(fileURLToPath(importMetaUrl));
}
