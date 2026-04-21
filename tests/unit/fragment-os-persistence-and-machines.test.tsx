// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FragmentOSPage } from '../../src/renderer/features/fragment-os/FragmentOSPage';
import { useFragmentStore } from '../../src/renderer/features/fragment-os/state/useFragmentStore';

function seedStore() {
  useFragmentStore.setState({
    sequence: 9058,
    receipts: [
      { id: '7052', time: '08:06', text: 'first receipt', x: 40, y: 90, rotation: -1.5, zone: '收件区', pinned: false },
      { id: '8658', time: '08:06', text: 'second receipt', x: 280, y: 98, rotation: 1, zone: '收件区', pinned: false }
    ],
    documents: [],
    folders: [
      { id: 'folder-1', name: '产品灵感', x: 72, y: 620, documentIds: [], receiptGroups: [] },
      { id: 'folder-2', name: '写作素材', x: 280, y: 630, documentIds: [], receiptGroups: [] }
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
    chooseStorageLocation: vi.fn().mockResolvedValue({
      canceled: false,
      baseDir: 'D:/Archive/FragmentOS',
      migratedFrom: 'C:/Users/Admin/Documents/FragmentOS'
    })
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

describe('FragmentOSPage persistence and machine flows', () => {
  beforeEach(() => {
    localStorage.clear();
    seedStore();
    Object.defineProperty(window, 'scrollTo', {
      configurable: true,
      value: vi.fn()
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('restores workspace ui state from markdown snapshot and persists it back', async () => {
    const api = mockFragmentApi({
      sequence: 9901,
      receipts: [
        { id: '7001', time: '09:11', text: 'restored receipt', x: 860, y: 720, rotation: 0, zone: '收件区', pinned: false }
      ],
      documents: [],
      folders: [
        { id: 'folder-9', name: '已恢复卷宗', x: 1320, y: 1480, documentIds: [], receiptGroups: [] }
      ],
      uiState: {
        camera: { x: -520, y: -360, scale: 1.4 },
        typewriterPos: { x: 910, y: 220 },
        printerPos: { x: 1380, y: 1160 }
      }
    });

    render(<FragmentOSPage />);

    const canvas = screen.getByTestId('canvas-transform');
    const typewriter = screen.getByTestId('typewriter');
    const printer = screen.getByTestId('printer');
    const receipt = await screen.findByTestId('receipt-7001');
    const folder = await screen.findByTestId('folder-folder-9');

    await waitFor(() => {
      expect(canvas.getAttribute('style')).toContain('translate(-520px, -360px) scale(1.4)');
      expect(typewriter.style.left).toBe('910px');
      expect(typewriter.style.top).toBe('220px');
      expect(printer.style.left).toBe('1380px');
      expect(printer.style.top).toBe('1160px');
      expect(receipt.style.left).toBe('860px');
      expect(receipt.style.top).toBe('720px');
      expect(folder.style.left).toBe('1320px');
      expect(folder.style.top).toBe('1480px');
    });

    await waitFor(() => {
      expect(api.saveWorkspace).toHaveBeenCalled();
    });

    const savedSnapshot = api.saveWorkspace.mock.calls.at(-1)?.[0];
    expect(savedSnapshot.uiState).toEqual({
      camera: { x: -520, y: -360, scale: 1.4 },
      typewriterPos: { x: 910, y: 220 },
      printerPos: { x: 1380, y: 1160 }
    });
  });

  test('prints paper from the printer and uses the moved printer position as the output origin', async () => {
    vi.useFakeTimers();
    mockFragmentApi(null);

    render(<FragmentOSPage />);

    const printer = screen.getByTestId('printer');
    const input = screen.getByPlaceholderText('记下一闪而过的念头...');
    const printButton = screen.getByRole('button', { name: 'PRINT' });

    fireEvent.change(input, { target: { value: 'A printed fragment' } });
    fireEvent.click(printButton);

    expect(screen.getByTestId('printer-output-paper')).toBeTruthy();

    fireEvent.pointerDown(printer, { button: 0, clientX: 540, clientY: 920 });
    fireEvent.pointerMove(window, { clientX: 720, clientY: 1180 });
    fireEvent.pointerUp(window, { clientX: 720, clientY: 1180 });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });

    const printed = useFragmentStore.getState().receipts.find((item) => item.text === 'A printed fragment');
    expect(printed).toBeDefined();
    expect(printed?.x).toBeGreaterThan(650);
    expect(printed?.y).toBeGreaterThan(1000);
    expect(screen.queryByTestId('printer-output-paper')).toBeNull();
  });

  test('dropping a receipt near the typewriter keeps the source receipt and leaves the generated document editable', async () => {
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
      await vi.advanceTimersByTimeAsync(7000);
    });

    expect(useFragmentStore.getState().documents).toHaveLength(1);
    expect(useFragmentStore.getState().receipts.some((item) => item.id === '7052')).toBe(true);
    expect(useFragmentStore.getState().documents[0]?.linkedReceiptIds).toContain('7052');

    const docTextarea = screen.getAllByRole('textbox').find((element) => {
      return (element as HTMLTextAreaElement).value.includes('TYPEWRITER 结构化报告');
    }) as HTMLTextAreaElement | undefined;

    expect(docTextarea).toBeDefined();
    const editedValue = `${String((docTextarea as HTMLTextAreaElement).value)}\n附加备注：还能继续编辑`;

    fireEvent.change(docTextarea as HTMLTextAreaElement, { target: { value: editedValue } });

    expect((docTextarea as HTMLTextAreaElement).value).toContain('附加备注：还能继续编辑');
  }, 10000);

  test('reuses the typewriter drop zone even if the DOM rect goes stale after the first run', async () => {
    vi.useFakeTimers();
    mockFragmentApi(null);

    render(<FragmentOSPage />);

    const viewport = screen.getByTestId('canvas-viewport');
    const typewriter = screen.getByTestId('typewriter');
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(rect(160, 120, 1280, 800));
    const rectSpy = vi.spyOn(typewriter, 'getBoundingClientRect');
    let rectCalls = 0;
    rectSpy.mockImplementation(() => {
      rectCalls += 1;
      if (rectCalls === 1) {
        return rect(500, 80, 480, 120);
      }

      return rect(120, 24, 120, 40);
    });

    const receipt1 = screen.getByTestId('receipt-7052');
    fireEvent.pointerDown(receipt1, { button: 0, clientX: 120, clientY: 120 });
    fireEvent.pointerMove(window, { clientX: 1018, clientY: 252 });
    fireEvent.pointerUp(window, { clientX: 1018, clientY: 252 });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(7000);
    });

    const receipt2 = screen.getByTestId('receipt-8658');
    fireEvent.pointerDown(receipt2, { button: 0, clientX: 320, clientY: 130 });
    fireEvent.pointerMove(window, { clientX: 1018, clientY: 252 });
    fireEvent.pointerUp(window, { clientX: 1018, clientY: 252 });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(7000);
    });

    expect(useFragmentStore.getState().documents).toHaveLength(2);
    expect(useFragmentStore.getState().receipts.filter((item) => item.hidden).map((item) => item.id)).toEqual(['7052', '8658']);
  }, 15000);

  test('shows a storage-location button in the folder modal and triggers directory selection', async () => {
    const api = mockFragmentApi(null);

    render(<FragmentOSPage />);

    const folder = await screen.findByTestId('folder-folder-1');
    fireEvent.doubleClick(folder);

    const button = await screen.findByRole('button', { name: '设置存放位置' });
    fireEvent.click(button);

    await waitFor(() => {
      expect(api.chooseStorageLocation).toHaveBeenCalledTimes(1);
    });
  });
});
