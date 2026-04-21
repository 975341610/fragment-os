// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FragmentOSPage } from '../../src/renderer/features/fragment-os/FragmentOSPage';
import { useFragmentStore } from '../../src/renderer/features/fragment-os/state/useFragmentStore';

function seedBaseStore() {
  useFragmentStore.setState({
    sequence: 9058,
    receipts: [
      { id: '7052', time: '08:06', text: 'first receipt', x: 40, y: 90, rotation: -1.5, zone: '收件区', pinned: false },
      { id: '8658', time: '08:06', text: 'second receipt', x: 280, y: 98, rotation: 1, zone: '收件区', pinned: false }
    ],
    documents: [],
    folders: [
      { id: 'folder-1', name: '产品灵感', x: 72, y: 620, documentIds: [], receiptGroups: [] }
    ],
    selectedReceiptIds: [],
    activeDocumentId: null,
    activeFolderId: null,
    status: 'THERMAL SYSTEM READY'
  });
}

function mockFragmentApi(snapshot: unknown = null) {
  const api = {
    saveDocument: vi.fn().mockResolvedValue({ path: 'doc.md' }),
    deleteDocument: vi.fn().mockResolvedValue({ path: 'doc.md' }),
    saveFolderSummary: vi.fn().mockResolvedValue({ path: 'folder.md' }),
    saveIndex: vi.fn().mockResolvedValue({ path: 'index.md' }),
    saveWorkspace: vi.fn().mockResolvedValue({ path: 'workspace.md' }),
    loadWorkspace: vi.fn().mockResolvedValue({ snapshot }),
    analyzeAI: vi.fn().mockResolvedValue({}),
    getStorageLocation: vi.fn().mockResolvedValue({
      baseDir: 'C:/Users/Admin/Documents/FragmentOS',
      defaultBaseDir: 'C:/Users/Admin/Documents/FragmentOS'
    }),
    chooseStorageLocation: vi.fn().mockResolvedValue({ canceled: true })
  };

  Object.defineProperty(window, 'fragmentApi', {
    configurable: true,
    value: api
  });

  return api;
}

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({})
  } as DOMRect;
}

describe('FragmentOSPage regressions', () => {
  beforeEach(() => {
    localStorage.clear();
    seedBaseStore();
    Object.defineProperty(window, 'scrollTo', {
      configurable: true,
      value: vi.fn()
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('typing animation keeps progressing after canvas pan instead of restarting', async () => {
    vi.useFakeTimers();
    mockFragmentApi(null);

    render(<FragmentOSPage />);

    const viewport = screen.getByTestId('canvas-viewport');
    const typewriter = screen.getByTestId('typewriter');
    const receipt = screen.getByTestId('receipt-7052');

    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(rect(160, 120, 1280, 800));
    vi.spyOn(typewriter, 'getBoundingClientRect').mockReturnValue(rect(500, 80, 480, 120));

    fireEvent.pointerDown(receipt, { button: 0, clientX: 120, clientY: 120 });
    fireEvent.pointerMove(window, { clientX: 1018, clientY: 252 });
    fireEvent.pointerUp(window, { clientX: 1018, clientY: 252 });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });

    const typingBody = screen.getByTestId('typing-document-body');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(140);
    });

    const beforePanLength = typingBody.textContent?.length ?? 0;

    fireEvent.pointerDown(viewport, { button: 2, clientX: 420, clientY: 320 });
    fireEvent.pointerMove(viewport, { clientX: 470, clientY: 370 });
    fireEvent.pointerUp(viewport, { button: 2, clientX: 470, clientY: 370 });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(56);
    });

    const afterPanLength = typingBody.textContent?.length ?? 0;
    expect(afterPanLength).toBeGreaterThan(beforePanLength);
  });

  test('editing a generated document preserves freeform deletions instead of reconstructing template text', async () => {
    mockFragmentApi(null);
    useFragmentStore.setState({
      sequence: 9058,
      receipts: [],
      documents: [
        {
          id: 'doc-1',
          title: '结构化文档 1',
          linkedReceiptIds: ['7052'],
          keywords: ['灵感', '执行'],
          structuredSummary: '原始摘要',
          actionSteps: ['第一步', '第二步'],
          promptTemplate: '原始 prompt',
          personalNotes: '原始备注',
          x: 620,
          y: 240,
          createdAt: '2026-04-17T00:00:00.000Z',
          updatedAt: '2026-04-17T00:00:00.000Z'
        }
      ],
      folders: [{ id: 'folder-1', name: '产品灵感', x: 72, y: 620, documentIds: [], receiptGroups: [] }],
      selectedReceiptIds: [],
      activeDocumentId: null,
      activeFolderId: null,
      status: 'THERMAL SYSTEM READY'
    });

    render(<FragmentOSPage />);

    const docTextarea = screen.getAllByRole('textbox').find((element) => {
      return (element as HTMLTextAreaElement).value.includes('TYPEWRITER');
    }) as HTMLTextAreaElement | undefined;

    expect(docTextarea).toBeDefined();

    fireEvent.change(docTextarea as HTMLTextAreaElement, {
      target: { value: '只保留这一句' }
    });

    await waitFor(() => {
      expect((docTextarea as HTMLTextAreaElement).value).toBe('只保留这一句');
    });
  });

  test('deleting a document from folder view removes it from folder data', async () => {
    const api = mockFragmentApi(null);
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
          structuredSummary: '原始摘要',
          actionSteps: ['第一步'],
          promptTemplate: '原始 prompt',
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

    render(<FragmentOSPage />);

    fireEvent.doubleClick(screen.getByTestId('folder-folder-1'));

    fireEvent.click(await screen.findByRole('button', { name: '删除文档 doc-1' }));

    await waitFor(() => {
      expect(useFragmentStore.getState().documents).toHaveLength(0);
      expect(useFragmentStore.getState().folders[0]?.documentIds).toEqual([]);
      expect(useFragmentStore.getState().folders[0]?.receiptGroups).toEqual([]);
    });

    expect(api.deleteDocument).toHaveBeenCalledWith({
      id: 'doc-1',
      createdAt: '2026-04-17T00:00:00.000Z'
    });
  });

  test('printed receipts can be deleted from the desktop', async () => {
    vi.useFakeTimers();
    mockFragmentApi(null);

    render(<FragmentOSPage />);

    fireEvent.change(screen.getByPlaceholderText('记下一闪而过的念头...'), {
      target: { value: 'A printed fragment' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'PRINT' }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });

    const printedReceipt = screen.getByTestId('receipt-9059');
    await act(async () => {
      fireEvent.click(within(printedReceipt).getByRole('button', { name: '删除小票 9059' }));
    });

    expect(useFragmentStore.getState().receipts.some((item) => item.id === '9059')).toBe(false);
  }, 10000);
});
