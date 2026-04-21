import fs from 'node:fs/promises';
import path from 'node:path';
import { ensureMarkdownDirs, sanitizeFileName } from './path';

type FolderDocument = {
  id: string;
  title: string;
  linkedReceiptIds: string[];
  updatedAt: string;
};

export type PersistFolderPayload = {
  folderId: string;
  folderName: string;
  documents: FolderDocument[];
};

function buildFolderSummaryMarkdown(payload: PersistFolderPayload) {
  const lines = payload.documents.map((doc) => `## ${doc.title}\n- Document ID: ${doc.id}\n- 最近更新: ${doc.updatedAt}\n- 关联 Receipt: ${doc.linkedReceiptIds.join(', ')}\n`);
  return `# 文件夹汇总：${payload.folderName}\n\n- Folder ID: ${payload.folderId}\n- 文档数量: ${payload.documents.length}\n\n${lines.join('\n')}`;
}

export async function saveFolderSummaryMarkdown(payload: PersistFolderPayload) {
  const { foldersDir } = await ensureMarkdownDirs();
  const fullPath = path.join(foldersDir, `${sanitizeFileName(payload.folderName)}.md`);
  await fs.writeFile(fullPath, buildFolderSummaryMarkdown(payload), 'utf8');
  return { path: fullPath };
}
