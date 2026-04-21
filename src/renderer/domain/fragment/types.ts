export type Zone = '收件区' | '聚类区' | '归档区';

export type Receipt = {
  id: string;
  text: string;
  time: string;
  pinned: boolean;
  hidden?: boolean;
  x: number;
  y: number;
  rotation: number;
  zone: Zone;
};

export type DocumentSheet = {
  id: string;
  title: string;
  content?: string;
  linkedReceiptIds: string[];
  keywords: string[];
  structuredSummary: string;
  actionSteps: string[];
  promptTemplate: string;
  personalNotes: string;
  x: number;
  y: number;
  folderId?: string;
  createdAt: string;
  updatedAt: string;
};

export type FolderRecord = {
  id: string;
  name: string;
  x: number;
  y: number;
  documentIds: string[];
  receiptGroups: { documentId: string; receiptIds: string[]; receiptSnapshots: { id: string; text: string }[] }[];
};
