import fs from 'node:fs/promises';
import path from 'node:path';
import { ensureMarkdownDirs, sanitizeFileName } from './path';

export type PersistDocumentPayload = {
  id: string;
  title: string;
  content?: string;
  keywords: string[];
  structuredSummary: string;
  actionSteps: string[];
  promptTemplate: string;
  personalNotes: string;
  linkedReceiptIds: string[];
  folderId?: string;
  createdAt: string;
};

export type DeleteDocumentPayload = Pick<PersistDocumentPayload, 'id' | 'createdAt'>;

export function resolveDocumentMarkdownPath(documentsDir: string, payload: DeleteDocumentPayload) {
  const datePrefix = payload.createdAt.slice(0, 10);
  const targetDir = path.join(documentsDir, datePrefix);
  return path.join(targetDir, `${sanitizeFileName(payload.id)}.md`);
}

export function buildDocumentMarkdown(input: PersistDocumentPayload) {
  if (input.content?.trim()) {
    return `# ${input.title}\n\n- 创建时间: ${input.createdAt}\n- Document ID: ${input.id}\n- 关联 Receipt: ${input.linkedReceiptIds.join(', ')}\n- 所属文件夹: ${input.folderId ?? '未归档'}\n\n## 当前内容\n${input.content}\n`;
  }

  return `# ${input.title}\n\n- 创建时间: ${input.createdAt}\n- Document ID: ${input.id}\n- 关联 Receipt: ${input.linkedReceiptIds.join(', ')}\n- 所属文件夹: ${input.folderId ?? '未归档'}\n\n## 高频词汇\n${input.keywords.map((k) => `- ${k}`).join('\n')}\n\n## 结构化提炼\n${input.structuredSummary}\n\n## 任务拆分\n${input.actionSteps.map((step) => `- [ ] ${step}`).join('\n')}\n\n## AI 提示词\n\`\`\`text\n${input.promptTemplate}\n\`\`\`\n\n## 个人备注\n${input.personalNotes || '（空）'}\n`;
}

export async function saveDocumentMarkdown(payload: PersistDocumentPayload) {
  const { documentsDir } = await ensureMarkdownDirs();
  const datePrefix = payload.createdAt.slice(0, 10);
  const targetDir = path.join(documentsDir, datePrefix);
  await fs.mkdir(targetDir, { recursive: true });
  const fullPath = resolveDocumentMarkdownPath(documentsDir, payload);
  await fs.writeFile(fullPath, buildDocumentMarkdown(payload), 'utf8');
  return { path: fullPath };
}

export async function deleteDocumentMarkdown(payload: DeleteDocumentPayload) {
  const { documentsDir } = await ensureMarkdownDirs();
  const fullPath = resolveDocumentMarkdownPath(documentsDir, payload);
  await fs.rm(fullPath, { force: true });
  return { path: fullPath };
}
