import fs from 'node:fs/promises';
import path from 'node:path';

const storagePreferenceFileName = 'fragment-os-storage.json';

type StoragePreferencePayload = {
  baseDir: string;
};

export function normalizeStorageRootFromParent(parentDir: string) {
  return path.join(parentDir, 'FragmentOS');
}

export function getStoragePreferencePath(userDataDir: string) {
  return path.join(userDataDir, storagePreferenceFileName);
}

export async function loadStoragePreference(userDataDir: string) {
  try {
    const raw = await fs.readFile(getStoragePreferencePath(userDataDir), 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoragePreferencePayload>;
    return typeof parsed.baseDir === 'string' && parsed.baseDir.trim() ? parsed.baseDir : null;
  } catch {
    return null;
  }
}

export async function saveStoragePreference(userDataDir: string, baseDir: string) {
  await fs.mkdir(userDataDir, { recursive: true });
  const payload: StoragePreferencePayload = { baseDir };
  await fs.writeFile(getStoragePreferencePath(userDataDir), JSON.stringify(payload, null, 2), 'utf8');
}

async function pathExists(targetPath: string) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function copyIfExists(sourcePath: string, targetPath: string) {
  if (!(await pathExists(sourcePath))) return;
  await fs.cp(sourcePath, targetPath, { recursive: true, force: true });
}

export async function ensureStorageTree(baseDir: string) {
  const documentsDir = path.join(baseDir, 'documents');
  const foldersDir = path.join(baseDir, 'folders');
  await fs.mkdir(documentsDir, { recursive: true });
  await fs.mkdir(foldersDir, { recursive: true });
  return { baseDir, documentsDir, foldersDir };
}

export async function migrateStorageLibrary(sourceRoot: string, targetRoot: string) {
  await ensureStorageTree(targetRoot);

  if (path.resolve(sourceRoot) === path.resolve(targetRoot)) {
    return;
  }

  await copyIfExists(path.join(sourceRoot, 'workspace.md'), path.join(targetRoot, 'workspace.md'));
  await copyIfExists(path.join(sourceRoot, 'index.md'), path.join(targetRoot, 'index.md'));
  await copyIfExists(path.join(sourceRoot, 'documents'), path.join(targetRoot, 'documents'));
  await copyIfExists(path.join(sourceRoot, 'folders'), path.join(targetRoot, 'folders'));
}
