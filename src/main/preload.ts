import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('fragmentApi', {
  saveDocument: (payload: unknown) => ipcRenderer.invoke('fragment:save-document', payload),
  deleteDocument: (payload: unknown) => ipcRenderer.invoke('fragment:delete-document', payload),
  saveFolderSummary: (payload: unknown) => ipcRenderer.invoke('fragment:save-folder-summary', payload),
  saveIndex: (payload: unknown) => ipcRenderer.invoke('fragment:save-index', payload),
  saveWorkspace: (payload: unknown) => ipcRenderer.invoke('fragment:save-workspace', payload),
  loadWorkspace: () => ipcRenderer.invoke('fragment:load-workspace'),
  analyzeAI: (payload: unknown) => ipcRenderer.invoke('fragment:analyze-ai', payload),
  getStorageLocation: () => ipcRenderer.invoke('fragment:get-storage-location'),
  chooseStorageLocation: () => ipcRenderer.invoke('fragment:choose-storage-location')
});
