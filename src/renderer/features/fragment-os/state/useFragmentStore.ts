import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AIAnalysis } from '../../../services/ai/types';
import type { DocumentSheet, FolderRecord, Receipt, Zone } from '../../../domain/fragment/types';

const seedReceipts: Receipt[] = [
  { id: '7052', time: '08:06', text: '我们常常对一些生活小事斤斤计较，却对那些大事毫不在心。', x: 40, y: 90, rotation: -1.5, zone: '收件区', pinned: false },
  { id: '8658', time: '08:06', text: '写一个把灵感变执行的桌面系统。', x: 1040, y: 98, rotation: 1, zone: '收件区', pinned: false }
];

const seedFolders: FolderRecord[] = [
  { id: 'folder-1', name: '产品灵感', x: 72, y: 620, documentIds: [], receiptGroups: [] },
  { id: 'folder-2', name: '写作素材', x: 280, y: 630, documentIds: [], receiptGroups: [] },
  { id: 'folder-3', name: '生活观察', x: 488, y: 642, documentIds: [], receiptGroups: [] }
];

export const createReceiptId = (current: number) => String(current + 1);
export const canGenerateDocumentFromReceipts = (ids: string[]) => ids.length > 0;
export const mapDocumentToFolder = (folderId: string, documentId: string, receiptIds: string[]) => ({ folderId, documentId, receiptIds });

type FragmentState = {
  sequence: number;
  receipts: Receipt[];
  documents: DocumentSheet[];
  folders: FolderRecord[];
  selectedReceiptIds: string[];
  activeDocumentId: string | null;
  activeFolderId: string | null;
  status: string;
  printReceipt: (text: string, placement?: { x: number; y: number; rotation?: number; zone?: Zone }) => void;
  toggleSelectReceipt: (id: string) => void;
  clearSelection: () => void;
  moveReceipt: (id: string, x: number, y: number) => void;
  moveReceiptToZone: (id: string, zone: Zone) => void;
  togglePin: (id: string) => void;
  hideReceipt: (id: string) => void;
  removeReceipt: (id: string) => void;
  removeDocument: (id: string) => void;
  createDocumentFromAnalysis: (analysis: AIAnalysis) => DocumentSheet | null;
  updateDocument: (id: string, patch: Partial<DocumentSheet>) => void;
  moveDocument: (id: string, x: number, y: number) => void;
  assignDocumentToFolder: (documentId: string, folderId: string) => void;
  renameFolder: (folderId: string, name: string) => void;
  moveFolder: (folderId: string, x: number, y: number) => void;
  setActiveFolder: (folderId: string | null) => void;
  setActiveDocument: (documentId: string | null) => void;
  hydrateWorkspace: (snapshot: WorkspaceSnapshot) => void;
};

export type WorkspaceSnapshot = {
  sequence: number;
  receipts: Receipt[];
  documents: DocumentSheet[];
  folders: FolderRecord[];
  uiState?: {
    camera: { x: number; y: number; scale: number };
    typewriterPos: { x: number; y: number };
    printerPos: { x: number; y: number };
  };
};

export const useFragmentStore = create<FragmentState>()(persist((set, get) => ({
  sequence: 9058,
  receipts: seedReceipts,
  documents: [],
  folders: seedFolders,
  selectedReceiptIds: [],
  activeDocumentId: null,
  activeFolderId: null,
  status: 'THERMAL SYSTEM READY',
  printReceipt: (text, placement) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    set((state) => {
      const nextSequence = state.sequence + 1;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const index = state.receipts.length;
      const col = index % 2;
      const row = Math.floor(index / 2);
      const nextReceipt = placement
        ? {
            id: String(nextSequence),
            text: trimmed,
            time,
            pinned: false,
            hidden: false,
            zone: placement.zone ?? '收件区',
            x: placement.x,
            y: placement.y,
            rotation: placement.rotation ?? 0
          }
        : {
            id: String(nextSequence),
            text: trimmed,
            time,
            pinned: false,
            hidden: false,
            zone: '收件区' as const,
            x: col === 0 ? 140 : 390,
            y: 100 + row * 120,
            rotation: col === 0 ? -1.4 : 1.2
          };
      return {
        sequence: nextSequence,
        receipts: [...state.receipts, nextReceipt],
        status: `FRAGMENT #${nextSequence} PRINTED`
      };
    });
  },
  toggleSelectReceipt: (id) => {
    set((state) => {
      const exists = state.selectedReceiptIds.includes(id);
      return { selectedReceiptIds: exists ? state.selectedReceiptIds.filter((item) => item !== id) : [...state.selectedReceiptIds, id] };
    });
  },
  clearSelection: () => set({ selectedReceiptIds: [] }),
  moveReceipt: (id, x, y) => set((state) => ({ receipts: state.receipts.map((item) => (item.id === id ? { ...item, x, y } : item)) })),
  moveReceiptToZone: (id, zone) => {
    const anchors: Record<Zone, { x: number; y: number; rotation: number }> = {
      收件区: { x: 116, y: 98, rotation: -2.2 },
      聚类区: { x: 1040, y: 160, rotation: 1.8 },
      归档区: { x: 1010, y: 510, rotation: -0.2 }
    };

    set((state) => {
      const count = state.receipts.filter((item) => item.zone === zone && item.id !== id).length;
      const col = count % 2;
      const row = Math.floor(count / 2);
      const target = anchors[zone];
      return {
        receipts: state.receipts.map((item) =>
          item.id === id
            ? { ...item, zone, x: target.x + col * 180, y: target.y + row * 106, rotation: target.rotation + (count % 3 === 0 ? -1 : count % 3 === 1 ? 0.8 : -0.35) }
            : item
        )
      };
    });
  },
  togglePin: (id) => set((state) => ({ receipts: state.receipts.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item)) })),
  hideReceipt: (id) => set((state) => ({ receipts: state.receipts.map((item) => (item.id === id ? { ...item, hidden: true } : item)) })),
  removeReceipt: (id) =>
    set((state) => ({
      receipts: state.receipts.filter((item) => item.id !== id),
      documents: state.documents.map((item) =>
        item.linkedReceiptIds.includes(id)
          ? { ...item, linkedReceiptIds: item.linkedReceiptIds.filter((receiptId) => receiptId !== id), updatedAt: new Date().toISOString() }
          : item
      ),
      folders: state.folders.map((folder) => ({
        ...folder,
        receiptGroups: folder.receiptGroups.map((group) => ({
          ...group,
          receiptIds: group.receiptIds.filter((receiptId) => receiptId !== id),
          receiptSnapshots: group.receiptSnapshots.filter((snapshot) => snapshot.id !== id)
        }))
      })),
      selectedReceiptIds: state.selectedReceiptIds.filter((item) => item !== id)
    })),
  removeDocument: (id) =>
    set((state) => ({
      documents: state.documents.filter((item) => item.id !== id),
      folders: state.folders.map((folder) => ({
        ...folder,
        documentIds: folder.documentIds.filter((documentId) => documentId !== id),
        receiptGroups: folder.receiptGroups.filter((group) => group.documentId !== id)
      })),
      activeDocumentId: state.activeDocumentId === id ? null : state.activeDocumentId
    })),
  createDocumentFromAnalysis: (analysis) => {
    const state = get();
    if (!canGenerateDocumentFromReceipts(state.selectedReceiptIds)) return null;
    const targetReceipts = state.receipts.filter((item) => state.selectedReceiptIds.includes(item.id));
    const now = new Date().toISOString();
    const docCount = state.documents.filter((item) => !item.folderId).length;

    const doc: DocumentSheet = {
      id: `doc-${Date.now()}`,
      title: `结构化文档 ${state.documents.length + 1}`,
      content: '',
      linkedReceiptIds: targetReceipts.map((item) => item.id),
      keywords: analysis.keywords,
      structuredSummary: analysis.structuredSummary,
      actionSteps: analysis.actionSteps,
      promptTemplate: analysis.promptTemplate,
      personalNotes: '',
      x: 560 + (docCount % 3) * 72,
      y: 180 + Math.floor(docCount / 3) * 90,
      createdAt: now,
      updatedAt: now
    };

    set({
      documents: [...state.documents, doc],
      activeDocumentId: doc.id,
      selectedReceiptIds: [],
      receipts: state.receipts.map((item) => (targetReceipts.some((r) => r.id === item.id) ? { ...item, zone: '聚类区' } : item)),
      status: `DOCUMENT ${doc.id} GENERATED`
    });

    return doc;
  },
  updateDocument: (id, patch) => set((state) => ({ documents: state.documents.map((item) => (item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item)) })),
  moveDocument: (id, x, y) =>
    set((state) => ({
      documents: state.documents.map((item) => (item.id === id ? { ...item, x, y, updatedAt: new Date().toISOString() } : item))
    })),
  assignDocumentToFolder: (documentId, folderId) => {
    set((state) => {
      const doc = state.documents.find((item) => item.id === documentId);
      if (!doc) return state;
      const mapped = mapDocumentToFolder(folderId, documentId, doc.linkedReceiptIds);
      const snapshots = state.receipts
        .filter((item) => mapped.receiptIds.includes(item.id))
        .map((item) => ({ id: item.id, text: item.text }));

      return {
        folders: state.folders.map((folder) => {
          if (folder.id !== folderId) return folder;
          const docIds = folder.documentIds.includes(documentId) ? folder.documentIds : [...folder.documentIds, documentId];
          const exists = folder.receiptGroups.some((group) => group.documentId === documentId);
          const receiptGroups = exists
            ? folder.receiptGroups.map((group) =>
                group.documentId === documentId
                  ? { ...group, receiptIds: mapped.receiptIds, receiptSnapshots: snapshots.length ? snapshots : group.receiptSnapshots }
                  : group
              )
            : [...folder.receiptGroups, { documentId: mapped.documentId, receiptIds: mapped.receiptIds, receiptSnapshots: snapshots }];
          return { ...folder, documentIds: docIds, receiptGroups };
        }),
        documents: state.documents.map((item) => (item.id === documentId ? { ...item, folderId, updatedAt: new Date().toISOString() } : item)),
        status: `DOCUMENT ${documentId} ARCHIVED`
      };
    });
  },
  renameFolder: (folderId, name) => set((state) => ({ folders: state.folders.map((folder) => (folder.id === folderId ? { ...folder, name } : folder)) })),
  moveFolder: (folderId, x, y) =>
    set((state) => ({
      folders: state.folders.map((folder) => (folder.id === folderId ? { ...folder, x, y } : folder))
    })),
  setActiveFolder: (folderId) => set({ activeFolderId: folderId }),
  setActiveDocument: (documentId) => set({ activeDocumentId: documentId }),
  hydrateWorkspace: (snapshot) =>
    set(() => ({
      sequence: Number.isFinite(snapshot.sequence) ? snapshot.sequence : 9058,
      receipts: Array.isArray(snapshot.receipts) ? snapshot.receipts : seedReceipts,
      documents: Array.isArray(snapshot.documents) ? snapshot.documents : [],
      folders: Array.isArray(snapshot.folders) && snapshot.folders.length > 0 ? snapshot.folders : seedFolders
    }))
}), {
  name: 'fragment-os-store-v1',
  partialize: (state) => ({
    sequence: state.sequence,
    receipts: state.receipts,
    documents: state.documents,
    folders: state.folders
  })
}));
