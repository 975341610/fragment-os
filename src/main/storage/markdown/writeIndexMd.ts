import fs from 'node:fs/promises';
import path from 'node:path';
import { ensureMarkdownDirs } from './path';

export type PersistIndexPayload = {
  documents: { id: string; title: string; updatedAt: string; folderId?: string }[];
  folders: { id: string; name: string; documentIds: string[] }[];
};

function buildIndexMarkdown(payload: PersistIndexPayload) {
  const docLines = payload.documents.map((doc) => `- ${doc.title} (${doc.id}) | ${doc.updatedAt} | ${doc.folderId ?? '未归档'}`).join('\n');
  const folderLines = payload.folders.map((folder) => `- ${folder.name} (${folder.id})：${folder.documentIds.length} 篇文档`).join('\n');
  return `# Fragment OS 索引\n\n## 文档总览\n${docLines || '- 暂无文档'}\n\n## 文件夹总览\n${folderLines || '- 暂无文件夹'}\n`;
}

export async function saveIndexMarkdown(payload: PersistIndexPayload) {
  const { baseDir } = await ensureMarkdownDirs();
  const fullPath = path.join(baseDir, 'index.md');
  await fs.writeFile(fullPath, buildIndexMarkdown(payload), 'utf8');
  return { path: fullPath };
}
