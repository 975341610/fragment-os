import type { DocumentSheet, FolderRecord } from '../../domain/fragment/types';
import type { WorkspaceSnapshot } from '../../features/fragment-os/state/useFragmentStore';

export type StorageLocationInfo = {
  baseDir: string;
  defaultBaseDir: string;
};

export type ChooseStorageLocationResult = {
  canceled: boolean;
  baseDir?: string;
  migratedFrom?: string;
  error?: string;
};

export async function saveDocument(doc: DocumentSheet) {
  return window.fragmentApi.saveDocument({
    id: doc.id,
    title: doc.title,
    content: doc.content,
    keywords: doc.keywords,
    structuredSummary: doc.structuredSummary,
    actionSteps: doc.actionSteps,
    promptTemplate: doc.promptTemplate,
    personalNotes: doc.personalNotes,
    linkedReceiptIds: doc.linkedReceiptIds,
    folderId: doc.folderId,
    createdAt: doc.createdAt
  });
}

export async function deleteDocument(doc: Pick<DocumentSheet, 'id' | 'createdAt'>) {
  return window.fragmentApi.deleteDocument({
    id: doc.id,
    createdAt: doc.createdAt
  });
}

export async function saveFolderSummary(folder: FolderRecord, docs: DocumentSheet[]) {
  return window.fragmentApi.saveFolderSummary({
    folderId: folder.id,
    folderName: folder.name,
    documents: docs.map((doc) => ({
      id: doc.id,
      title: doc.title,
      linkedReceiptIds: doc.linkedReceiptIds,
      updatedAt: doc.updatedAt
    }))
  });
}

export async function saveIndex(documents: DocumentSheet[], folders: FolderRecord[]) {
  return window.fragmentApi.saveIndex({
    documents: documents.map((doc) => ({
      id: doc.id,
      title: doc.title,
      updatedAt: doc.updatedAt,
      folderId: doc.folderId
    })),
    folders: folders.map((folder) => ({
      id: folder.id,
      name: folder.name,
      documentIds: folder.documentIds
    }))
  });
}

export async function saveWorkspace(snapshot: WorkspaceSnapshot) {
  return window.fragmentApi.saveWorkspace(snapshot);
}

export async function loadWorkspace() {
  const result = await window.fragmentApi.loadWorkspace();
  return result.snapshot as WorkspaceSnapshot | null;
}

export async function getStorageLocation() {
  return window.fragmentApi.getStorageLocation() as Promise<StorageLocationInfo>;
}

export async function chooseStorageLocation() {
  return window.fragmentApi.chooseStorageLocation() as Promise<ChooseStorageLocationResult>;
}
