// @vitest-environment jsdom

import { beforeEach, describe, expect, test } from 'vitest';
import { canGenerateDocumentFromReceipts, createReceiptId, mapDocumentToFolder, useFragmentStore } from '../../src/renderer/features/fragment-os/state/useFragmentStore';

describe('store utils', () => {
  beforeEach(() => {
    useFragmentStore.setState({
      sequence: 9058,
      receipts: [
        { id: '7052', time: '08:06', text: 'first receipt', x: 40, y: 90, rotation: -1.5, zone: '收件区', pinned: false }
      ],
      documents: [
        {
          id: 'doc-1',
          title: '结构化文档 1',
          linkedReceiptIds: ['7052'],
          keywords: ['灵感'],
          structuredSummary: 'summary',
          actionSteps: ['step'],
          promptTemplate: 'prompt',
          personalNotes: '',
          x: 620,
          y: 240,
          folderId: 'folder-1',
          createdAt: '2026-04-17T00:00:00.000Z',
          updatedAt: '2026-04-17T00:00:00.000Z'
        }
      ],
      folders: [
        {
          id: 'folder-1',
          name: '产品灵感',
          x: 72,
          y: 620,
          documentIds: ['doc-1'],
          receiptGroups: [{ documentId: 'doc-1', receiptIds: ['7052'], receiptSnapshots: [{ id: '7052', text: 'first receipt' }] }]
        }
      ],
      selectedReceiptIds: [],
      activeDocumentId: null,
      activeFolderId: null,
      status: 'THERMAL SYSTEM READY'
    });
  });

  test('createReceiptId increments', () => {
    expect(createReceiptId(9058)).toBe('9059');
  });

  test('canGenerateDocumentFromReceipts checks length', () => {
    expect(canGenerateDocumentFromReceipts([])).toBe(false);
    expect(canGenerateDocumentFromReceipts(['r-1'])).toBe(true);
  });

  test('mapDocumentToFolder maps fields', () => {
    const result = mapDocumentToFolder('folder-a', 'doc-1', ['r-1', 'r-2']);
    expect(result.folderId).toBe('folder-a');
    expect(result.documentId).toBe('doc-1');
    expect(result.receiptIds.length).toBe(2);
  });

  test('removeReceipt also removes folder and document references to that receipt', () => {
    useFragmentStore.getState().removeReceipt('7052');

    const next = useFragmentStore.getState();
    expect(next.receipts).toHaveLength(0);
    expect(next.documents[0]?.linkedReceiptIds).toEqual([]);
    expect(next.folders[0]?.receiptGroups[0]?.receiptIds ?? []).toEqual([]);
    expect(next.folders[0]?.receiptGroups[0]?.receiptSnapshots ?? []).toEqual([]);
  });
});
