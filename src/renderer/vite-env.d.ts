/// <reference types="vite/client" />

declare global {
  interface Window {
    fragmentApi: {
      saveDocument: (payload: unknown) => Promise<{ path: string }>;
      deleteDocument: (payload: unknown) => Promise<{ path: string }>;
      saveFolderSummary: (payload: unknown) => Promise<{ path: string }>;
      saveIndex: (payload: unknown) => Promise<{ path: string }>;
      saveWorkspace: (payload: unknown) => Promise<{ path: string }>;
      loadWorkspace: () => Promise<{ snapshot: unknown | null }>;
      analyzeAI: (payload: unknown) => Promise<unknown>;
      getStorageLocation: () => Promise<{ baseDir: string; defaultBaseDir: string }>;
      chooseStorageLocation: () => Promise<{ canceled: boolean; baseDir?: string; migratedFrom?: string; error?: string }>;
    };
  }
}

export {};
