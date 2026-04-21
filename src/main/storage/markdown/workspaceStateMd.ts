import fs from 'node:fs/promises';
import path from 'node:path';
import { ensureMarkdownDirs } from './path';

export type WorkspaceSnapshot = {
  sequence: number;
  receipts: unknown[];
  documents: unknown[];
  folders: unknown[];
  uiState?: {
    camera: { x: number; y: number; scale: number };
    typewriterPos: { x: number; y: number };
    printerPos: { x: number; y: number };
  };
};

function buildWorkspaceMarkdown(snapshot: WorkspaceSnapshot) {
  const payload = JSON.stringify(snapshot, null, 2);
  return `# Fragment OS 工作区快照
> 此文件用于本地恢复桌面状态，包括画布视角、机器位置、票据内容与文件夹关联。
\`\`\`json
${payload}
\`\`\`
`;
}

export async function saveWorkspaceSnapshotMarkdown(snapshot: WorkspaceSnapshot) {
  const { baseDir } = await ensureMarkdownDirs();
  const fullPath = path.join(baseDir, 'workspace.md');
  await fs.writeFile(fullPath, buildWorkspaceMarkdown(snapshot), 'utf8');
  return { path: fullPath };
}

export async function loadWorkspaceSnapshotMarkdown() {
  const { baseDir } = await ensureMarkdownDirs();
  const fullPath = path.join(baseDir, 'workspace.md');
  try {
    const content = await fs.readFile(fullPath, 'utf8');
    const match = content.match(/```json\s*([\s\S]*?)\s*```/);
    if (!match?.[1]) return { snapshot: null as WorkspaceSnapshot | null };
    const parsed = JSON.parse(match[1]) as WorkspaceSnapshot;
    return { snapshot: parsed };
  } catch {
    return { snapshot: null as WorkspaceSnapshot | null };
  }
}
