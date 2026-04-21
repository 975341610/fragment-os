import { app } from 'electron';
import path from 'node:path';
import {
  ensureStorageTree,
  loadStoragePreference,
  migrateStorageLibrary,
  normalizeStorageRootFromParent,
  saveStoragePreference
} from './storageLocation';

export async function ensureMarkdownDirs() {
  const baseDir = await getActiveStorageBaseDir();
  return ensureStorageTree(baseDir);
}

export function getDefaultStorageBaseDir() {
  return path.join(app.getPath('documents'), 'FragmentOS');
}

export async function getActiveStorageBaseDir() {
  const preferred = await loadStoragePreference(app.getPath('userData'));
  return preferred ?? getDefaultStorageBaseDir();
}

export async function getStorageLocationInfo() {
  return {
    baseDir: await getActiveStorageBaseDir(),
    defaultBaseDir: getDefaultStorageBaseDir()
  };
}

export async function setStorageLocationFromParent(parentDir: string) {
  const currentBaseDir = await getActiveStorageBaseDir();
  const nextBaseDir = normalizeStorageRootFromParent(parentDir);

  await migrateStorageLibrary(currentBaseDir, nextBaseDir);
  await saveStoragePreference(app.getPath('userData'), nextBaseDir);

  return {
    baseDir: nextBaseDir,
    migratedFrom: currentBaseDir
  };
}

export function sanitizeFileName(input: string) {
  return input.replace(/[\\/:*?"<>|]/g, '_').trim() || '未命名';
}
