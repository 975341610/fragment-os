import { dialog, ipcMain } from 'electron';
import { analyzeByProvider } from '../ai/analyze';
import { getStorageLocationInfo, setStorageLocationFromParent } from '../storage/markdown/path';
import { deleteDocumentMarkdown, saveDocumentMarkdown } from '../storage/markdown/writeDocumentMd';
import { saveFolderSummaryMarkdown } from '../storage/markdown/writeFolderSummaryMd';
import { saveIndexMarkdown } from '../storage/markdown/writeIndexMd';
import { loadWorkspaceSnapshotMarkdown, saveWorkspaceSnapshotMarkdown } from '../storage/markdown/workspaceStateMd';

export function registerFragmentIpc() {
  ipcMain.handle('fragment:save-document', async (_, payload) => saveDocumentMarkdown(payload as never));
  ipcMain.handle('fragment:delete-document', async (_, payload) => deleteDocumentMarkdown(payload as never));
  ipcMain.handle('fragment:save-folder-summary', async (_, payload) => saveFolderSummaryMarkdown(payload as never));
  ipcMain.handle('fragment:save-index', async (_, payload) => saveIndexMarkdown(payload as never));
  ipcMain.handle('fragment:save-workspace', async (_, payload) => saveWorkspaceSnapshotMarkdown(payload as never));
  ipcMain.handle('fragment:load-workspace', async () => loadWorkspaceSnapshotMarkdown());
  ipcMain.handle('fragment:analyze-ai', async (_, payload) => analyzeByProvider(payload as never));
  ipcMain.handle('fragment:get-storage-location', async () => getStorageLocationInfo());
  ipcMain.handle('fragment:choose-storage-location', async () => {
    const result = await dialog.showOpenDialog({
      title: '选择 FragmentOS 存放位置',
      properties: ['openDirectory', 'createDirectory']
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    try {
      const next = await setStorageLocationFromParent(result.filePaths[0]);
      return {
        canceled: false,
        ...next
      };
    } catch (error) {
      return {
        canceled: false,
        error: error instanceof Error ? error.message : '存放位置切换失败'
      };
    }
  });
}
