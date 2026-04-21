import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { mockedEnsureMarkdownDirs } = vi.hoisted(() => ({
  mockedEnsureMarkdownDirs: vi.fn()
}));

vi.mock('../../src/main/storage/markdown/path', async () => {
  const actual = await vi.importActual<typeof import('../../src/main/storage/markdown/path')>('../../src/main/storage/markdown/path');
  return {
    ...actual,
    ensureMarkdownDirs: mockedEnsureMarkdownDirs
  };
});

import { buildDocumentMarkdown, deleteDocumentMarkdown, saveDocumentMarkdown } from '../../src/main/storage/markdown/writeDocumentMd';

let tempRoot = '';
let documentsDir = '';

const payload = {
  id: 'doc-1',
  title: '测试文档',
  keywords: ['A'],
  structuredSummary: 'summary',
  actionSteps: ['step'],
  promptTemplate: 'prompt',
  linkedReceiptIds: ['r-1'],
  folderId: 'f-1',
  personalNotes: '',
  createdAt: '2026-04-17T00:00:00.000Z'
};

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'fragment-os-markdown-'));
  documentsDir = path.join(tempRoot, 'documents');
  mockedEnsureMarkdownDirs.mockResolvedValue({
    baseDir: tempRoot,
    documentsDir,
    foldersDir: path.join(tempRoot, 'folders')
  });
});

afterEach(async () => {
  mockedEnsureMarkdownDirs.mockReset();
  if (tempRoot) {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

describe('markdown writer', () => {
  test('contains required sections', () => {
    const md = buildDocumentMarkdown(payload);

    expect(md).toContain('## 高频词汇');
    expect(md).toContain('## 任务拆分');
    expect(md).toContain('## AI 提示词');
  });

  test('removes the persisted markdown file when a document is deleted', async () => {
    const saved = await saveDocumentMarkdown(payload);

    await expect(fs.readFile(saved.path, 'utf8')).resolves.toContain('# 测试文档');

    await deleteDocumentMarkdown({
      id: payload.id,
      createdAt: payload.createdAt
    });

    await expect(fs.access(saved.path)).rejects.toBeTruthy();
  });
});
