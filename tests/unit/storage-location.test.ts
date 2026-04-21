import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  loadStoragePreference,
  migrateStorageLibrary,
  normalizeStorageRootFromParent,
  saveStoragePreference
} from '../../src/main/storage/markdown/storageLocation';

const tempDirs: string[] = [];

async function createTempDir(prefix: string) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map(async (dir) => {
      await fs.rm(dir, { recursive: true, force: true });
    })
  );
});

describe('storage location helpers', () => {
  test('wraps the selected parent directory with a FragmentOS child directory', () => {
    expect(normalizeStorageRootFromParent('D:/Notes').replace(/\\/g, '/')).toBe('D:/Notes/FragmentOS');
  });

  test('persists and reloads the configured storage root', async () => {
    const userDataDir = await createTempDir('fragment-os-user-data-');

    await saveStoragePreference(userDataDir, 'D:/Vault/FragmentOS');

    await expect(loadStoragePreference(userDataDir)).resolves.toBe('D:/Vault/FragmentOS');
  });

  test('copies markdown library files into the new storage root without deleting the old one', async () => {
    const sourceRoot = await createTempDir('fragment-os-storage-source-');
    const targetRoot = await createTempDir('fragment-os-storage-target-');
    const sourceDocumentsDir = path.join(sourceRoot, 'documents', '2026-04-17');
    const sourceFoldersDir = path.join(sourceRoot, 'folders');

    await fs.mkdir(sourceDocumentsDir, { recursive: true });
    await fs.mkdir(sourceFoldersDir, { recursive: true });
    await fs.writeFile(path.join(sourceRoot, 'workspace.md'), '# workspace', 'utf8');
    await fs.writeFile(path.join(sourceRoot, 'index.md'), '# index', 'utf8');
    await fs.writeFile(path.join(sourceDocumentsDir, 'doc-1.md'), '# doc', 'utf8');
    await fs.writeFile(path.join(sourceFoldersDir, 'ideas.md'), '# folder', 'utf8');

    await migrateStorageLibrary(sourceRoot, targetRoot);

    await expect(fs.readFile(path.join(targetRoot, 'workspace.md'), 'utf8')).resolves.toBe('# workspace');
    await expect(fs.readFile(path.join(targetRoot, 'index.md'), 'utf8')).resolves.toBe('# index');
    await expect(fs.readFile(path.join(targetRoot, 'documents', '2026-04-17', 'doc-1.md'), 'utf8')).resolves.toBe('# doc');
    await expect(fs.readFile(path.join(targetRoot, 'folders', 'ideas.md'), 'utf8')).resolves.toBe('# folder');
    await expect(fs.readFile(path.join(sourceRoot, 'workspace.md'), 'utf8')).resolves.toBe('# workspace');
  });
});
