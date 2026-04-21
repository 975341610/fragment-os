// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('FragmentOSPage interactions', () => {
  beforeEach(() => {
    localStorage.clear();
    seedStore();
    Object.defineProperty(window, 'scrollTo', {
      configurable: true,
      value: vi.fn()
    });
    Object.defineProperty(window, 'fragmentApi', {
      configurable: true,
      value: {
        saveDocument: vi.fn().mockResolvedValue({ path: 'doc.md' }),
        deleteDocument: vi.fn().mockResolvedValue({ path: 'doc.md' }),
        saveFolderSummary: vi.fn().mockResolvedValue({ path: 'folder.md' }),
        saveIndex: vi.fn().mockResolvedValue({ path: 'index.md' }),
        saveWorkspace: vi.fn().mockResolvedValue({ path: 'workspace.md' }),
        loadWorkspace: vi.fn().mockResolvedValue({ snapshot: null }),
        analyzeAI: vi.fn().mockResolvedValue({}),
        getStorageLocation: vi.fn().mockResolvedValue({
          baseDir: 'C:/Users/Admin/Documents/FragmentOS',
          defaultBaseDir: 'C:/Users/Admin/Documents/FragmentOS'
        }),
        chooseStorageLocation: vi.fn().mockResolvedValue({ canceled: true })
      }
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('left button drags a receipt without moving the canvas', async () => {
    render(<FragmentOSPage />);

    const receipt = await screen.findByTestId('receipt-7052');
    const canvas = await screen.findByTestId('canvas-transform');
    const initialTransform = canvas.getAttribute('style') ?? '';

    fireEvent.pointerDown(receipt, { button: 0, clientX: 100, clientY: 120 });
    fireEvent.pointerMove(window, { clientX: 180, clientY: 170 });
    fireEvent.pointerUp(window, { clientX: 180, clientY: 170 });

    await waitFor(() => {
      expect(receipt.style.left).toBe('120px');
      expect(receipt.style.top).toBe('140px');
    });

    expect(canvas.getAttribute('style')).toContain('translate(-200px, -120px) scale(1)');
    expect(canvas.getAttribute('style')).toBe(initialTransform);
  });

  test('right button pans the canvas without moving the receipt world position', async () => {
    render(<FragmentOSPage />);

    const viewport = await screen.findByTestId('canvas-viewport');
    const canvas = await screen.findByTestId('canvas-transform');
    const receipt = await screen.findByTestId('receipt-7052');

    fireEvent.pointerDown(viewport, { button: 2, clientX: 400, clientY: 300 });
    fireEvent.pointerMove(viewport, { clientX: 460, clientY: 360 });
    fireEvent.pointerUp(viewport, { button: 2, clientX: 460, clientY: 360 });

    await waitFor(() => {
      expect(canvas.getAttribute('style')).toContain('translate(-140px, -60px) scale(1)');
    });

    expect(receipt.style.left).toBe('40px');
    expect(receipt.style.top).toBe('90px');
  });
});
