import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import type { DocumentSheet as DocumentModel, FolderRecord, Receipt } from '../../domain/fragment/types';
import { createAIProvider } from '../../services/ai/providerFactory';
import type { ProviderSettings } from '../../services/ai/types';
import { chooseStorageLocation, deleteDocument, getStorageLocation, loadWorkspace, saveDocument, saveFolderSummary, saveIndex, saveWorkspace } from '../../services/persistence/markdownClient';
import { clampPosition, getClientPoint, nextCameraOnWheel, worldRectToClientRect } from './logic/canvasMath';
import type { WorkspaceSnapshot } from './state/useFragmentStore';
import { useFragmentStore } from './state/useFragmentStore';

const defaultSettings: ProviderSettings = {
  providerType: 'mock',
  model: 'qwen2.5:7b',
  endpoint: 'http://127.0.0.1:11434',
  apiKey: ''
};

const prompts = ['记下一闪而过的念头...', '把此刻的小想法打印出来', '输入一句碎片，按下 PRINT'];

const legacyCanvasStorageKey = 'fragment-os-canvas-v1';
const defaultCamera = { x: -200, y: -120, scale: 1 };
const defaultTypewriterPos = { x: 540, y: 80 };
const defaultPrinterPos = { x: 520, y: 900 };
const typewriterDropTolerance = { x: 60, y: 70 };
const printerOutputOffset = { x: 120, y: 186 };

type WorkspaceUIState = NonNullable<WorkspaceSnapshot['uiState']>;

function readLegacyCanvasState(): WorkspaceUIState | null {
  const raw = localStorage.getItem(legacyCanvasStorageKey);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<WorkspaceUIState>;
    if (!parsed.camera || !parsed.typewriterPos || !parsed.printerPos) return null;
    return {
      camera: parsed.camera,
      typewriterPos: parsed.typewriterPos,
      printerPos: parsed.printerPos
    };
  } catch {
    return null;
  }
}

function buildWorkspaceSnapshot(
  latest: Pick<WorkspaceSnapshot, 'sequence' | 'receipts' | 'documents' | 'folders'>,
  uiState: WorkspaceUIState
): WorkspaceSnapshot {
  return {
    sequence: latest.sequence,
    receipts: latest.receipts,
    documents: latest.documents,
    folders: latest.folders,
    uiState
  };
}

function isWithinExpandedRect(
  point: { x: number; y: number },
  rect: { left: number; top: number; right: number; bottom: number },
  tolerance: { x: number; y: number }
) {
  return (
    point.x >= rect.left - tolerance.x &&
    point.x <= rect.right + tolerance.x &&
    point.y >= rect.top - tolerance.y &&
    point.y <= rect.bottom + tolerance.y
  );
}

function toFullContent(doc: DocumentModel) {
  return [
    '【 TYPEWRITER 结构化报告 】',
    '',
    '[高频词汇]：',
    ...doc.keywords.map((k) => `#${k}`),
    '',
    '[结构化提炼]：',
    doc.structuredSummary,
    '',
    '[行动拆解]：',
    ...doc.actionSteps.map((step) => `[ ] ${step}`),
    '',
    '[AI 建议 Prompt]：',
    doc.promptTemplate,
    '',
    '[个人备注（可编辑）]：',
    doc.personalNotes || ''
  ].join('\n');
}

function getDocumentContent(doc: DocumentModel) {
  return doc.content ?? toFullContent(doc);
}

function deriveDocumentTitle(content: string, fallback: string) {
  const firstLine = content
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);

  if (!firstLine) return fallback;
  return firstLine.replace(/^#+\s*/, '').slice(0, 48) || fallback;
}

function parseFullContent(content: string, current: DocumentModel): Partial<DocumentModel> {
  const lines = content.split('\n');
  const keywords: string[] = [];
  const actionSteps: string[] = [];
  let structuredSummary = '';
  let promptTemplate = '';
  let personalNotes = '';
  let section: 'none' | 'keywords' | 'summary' | 'actions' | 'prompt' | 'notes' = 'none';

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '[高频词汇]：') { section = 'keywords'; continue; }
    if (line === '[结构化提炼]：') { section = 'summary'; continue; }
    if (line === '[行动拆解]：') { section = 'actions'; continue; }
    if (line === '[AI 建议 Prompt]：') { section = 'prompt'; continue; }
    if (line === '[个人备注（可编辑）]：') { section = 'notes'; continue; }
    if (!line) continue;

    if (section === 'keywords') keywords.push(line.replace(/^#/, '').trim());
    if (section === 'summary') structuredSummary += `${structuredSummary ? '\n' : ''}${raw}`;
    if (section === 'actions') actionSteps.push(line.replace(/^\[\s?\]\s*/, '').trim());
    if (section === 'prompt') promptTemplate += `${promptTemplate ? '\n' : ''}${raw}`;
    if (section === 'notes') personalNotes += `${personalNotes ? '\n' : ''}${raw}`;
  }

  return {
    title: deriveDocumentTitle(content, current.title),
    content,
    keywords: keywords.filter(Boolean).length ? keywords.filter(Boolean) : current.keywords,
    structuredSummary: structuredSummary.trim() || current.structuredSummary,
    actionSteps: actionSteps.filter(Boolean).length ? actionSteps.filter(Boolean) : current.actionSteps,
    promptTemplate: promptTemplate.trim() || current.promptTemplate,
    personalNotes
  };
}

type DragState =
  | { kind: 'receipt'; id: string; startClient: { x: number; y: number }; origin: { x: number; y: number } }
  | { kind: 'folder'; id: string; startClient: { x: number; y: number }; origin: { x: number; y: number } }
  | { kind: 'document'; id: string; startClient: { x: number; y: number }; origin: { x: number; y: number } }
  | { kind: 'typewriter'; startClient: { x: number; y: number }; origin: { x: number; y: number } }
  | { kind: 'printer'; startClient: { x: number; y: number }; origin: { x: number; y: number } };

export function FragmentOSPage() {
  const store = useFragmentStore();

  const [draft, setDraft] = useState('');
  const [isPrinting, setIsPrinting] = useState(false);
  const [printingPaper, setPrintingPaper] = useState<{ text: string } | null>(null);
  const [machineState, setMachineState] = useState<'idle' | 'swallowing' | 'typing'>('idle');
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [typingDocIds, setTypingDocIds] = useState<string[]>([]);
  const [typingTargets, setTypingTargets] = useState<Record<string, string>>({});
  const [swallowingIds, setSwallowingIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [storageBaseDir, setStorageBaseDir] = useState('');
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [isSwitchingStorage, setIsSwitchingStorage] = useState(false);

  const [camera, setCamera] = useState(defaultCamera);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, camX: 0, camY: 0 });
  const cameraRef = useRef(camera);
  const printerPosRef = useRef(defaultPrinterPos);
  const typewriterPosRef = useRef(defaultTypewriterPos);
  const dragStateRef = useRef<DragState | null>(null);

  const [typewriterPos, setTypewriterPos] = useState(defaultTypewriterPos);
  const [printerPos, setPrinterPos] = useState(defaultPrinterPos);

  const typewriterRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trashRef = useRef<HTMLDivElement | null>(null);
  const folderRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [settings, setSettings] = useState<ProviderSettings>(defaultSettings);
  const [editingSettings, setEditingSettings] = useState<ProviderSettings>(defaultSettings);
  const provider = useMemo(() => createAIProvider(settings), [settings]);
  const board = useMemo(() => ({ width: 8000, height: 5000 }), []);

  useEffect(() => {
    const raw = localStorage.getItem('fragment-os-provider-settings');
    if (!raw) return;
    try {
      const next = { ...defaultSettings, ...(JSON.parse(raw) as ProviderSettings) };
      setSettings(next);
      setEditingSettings(next);
    } catch {
      setSettings(defaultSettings);
      setEditingSettings(defaultSettings);
    }
  }, []);

  useEffect(() => {
    cameraRef.current = camera;
    printerPosRef.current = printerPos;
    typewriterPosRef.current = typewriterPos;
  }, [camera, printerPos, typewriterPos]);

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      const [snapshot, storageInfo] = await Promise.all([
        loadWorkspace(),
        getStorageLocation().catch(() => null)
      ]);
      if (!mounted) return;

      if (snapshot) {
        useFragmentStore.getState().hydrateWorkspace(snapshot);
      }

      if (storageInfo?.baseDir) {
        setStorageBaseDir(storageInfo.baseDir);
      }

      const restoredUi = snapshot?.uiState ?? readLegacyCanvasState();
      if (restoredUi) {
        setCamera(restoredUi.camera);
        setTypewriterPos(restoredUi.typewriterPos);
        setPrinterPos(restoredUi.printerPos);
      }

      setHydrated(true);
    };
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!storageNotice) return;
    const timer = window.setTimeout(() => setStorageNotice(null), 3600);
    return () => window.clearTimeout(timer);
  }, [storageNotice]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(async () => {
      const latest = useFragmentStore.getState();
      const snapshot = buildWorkspaceSnapshot(latest, { camera, typewriterPos, printerPos });
      await saveWorkspace(snapshot);
      await saveIndex(latest.documents, latest.folders);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [hydrated, store.sequence, store.receipts, store.documents, store.folders, camera, typewriterPos, printerPos]);

  useEffect(() => {
    if (!hydrated) return;
    setTypewriterPos((prev) => clampPosition(prev.x, prev.y, 480, 120, board.width, board.height));
    setPrinterPos((prev) => clampPosition(prev.x, prev.y, 500, 230, board.width, board.height));

    const latest = useFragmentStore.getState();
    latest.receipts.forEach((item) => {
      const next = clampPosition(item.x, item.y, 260, 170, board.width, board.height);
      if (next.x !== item.x || next.y !== item.y) {
        latest.moveReceipt(item.id, next.x, next.y);
      }
    });
    latest.folders.forEach((item) => {
      const next = clampPosition(item.x, item.y, 240, 160, board.width, board.height);
      if (next.x !== item.x || next.y !== item.y) {
        latest.moveFolder(item.id, next.x, next.y);
      }
    });
    latest.documents.forEach((item) => {
      const next = clampPosition(item.x, item.y, 440, 520, board.width, board.height);
      if (next.x !== item.x || next.y !== item.y) {
        latest.moveDocument(item.id, next.x, next.y);
      }
    });
  }, [hydrated, board.width, board.height]);

  async function syncIndex() {
    const latest = useFragmentStore.getState();
    await saveIndex(latest.documents, latest.folders);
  }

  async function persistDoc(docId: string) {
    const latest = useFragmentStore.getState();
    const doc = latest.documents.find((item) => item.id === docId);
    if (!doc) return;
    await saveDocument(doc);
    await syncIndex();
  }

  async function persistFolder(folderId: string) {
    const latest = useFragmentStore.getState();
    const folder = latest.folders.find((item) => item.id === folderId);
    if (!folder) return;
    const docs = latest.documents.filter((item) => item.folderId === folderId);
    await saveFolderSummary(folder, docs);
  }

  async function flushLibraryToDisk() {
    const latest = useFragmentStore.getState();
    const snapshot = buildWorkspaceSnapshot(latest, {
      camera: cameraRef.current,
      typewriterPos: typewriterPosRef.current,
      printerPos: printerPosRef.current
    });

    await saveWorkspace(snapshot);

    for (const doc of latest.documents) {
      await saveDocument(doc);
    }

    for (const folder of latest.folders) {
      const docs = latest.documents.filter((item) => item.folderId === folder.id);
      await saveFolderSummary(folder, docs);
    }

    await saveIndex(latest.documents, latest.folders);
  }

  async function removeReceiptAndSync(receiptId: string) {
    const latest = useFragmentStore.getState();
    const affectedDocIds = latest.documents.filter((item) => item.linkedReceiptIds.includes(receiptId)).map((item) => item.id);
    const affectedFolderIds = latest.folders
      .filter((folder) => folder.receiptGroups.some((group) => group.receiptIds.includes(receiptId) || group.receiptSnapshots.some((snapshot) => snapshot.id === receiptId)))
      .map((folder) => folder.id);

    store.removeReceipt(receiptId);

    for (const docId of affectedDocIds) {
      await persistDoc(docId);
    }

    for (const folderId of affectedFolderIds) {
      await persistFolder(folderId);
    }

    await syncIndex();
  }

  async function removeDocumentAndSync(docId: string) {
    const latest = useFragmentStore.getState();
    const targetDoc = latest.documents.find((item) => item.id === docId);
    if (!targetDoc) return;
    const affectedFolderIds = latest.folders.filter((folder) => folder.documentIds.includes(docId)).map((folder) => folder.id);

    await deleteDocument(targetDoc);
    store.removeDocument(docId);

    for (const folderId of affectedFolderIds) {
      await persistFolder(folderId);
    }

    await syncIndex();
  }

  async function handlePrint() {
    const nextText = draft.trim();
    if (!nextText || isPrinting) return;
    setIsPrinting(true);
    setPrintingPaper({ text: nextText });
    window.setTimeout(async () => {
      const spawnedAt = clampPosition(
        printerPosRef.current.x + printerOutputOffset.x,
        printerPosRef.current.y + printerOutputOffset.y,
        260,
        170,
        board.width,
        board.height
      );

      store.printReceipt(nextText, {
        x: spawnedAt.x,
        y: spawnedAt.y,
        rotation: -0.8
      });
      setDraft('');
      setIsPrinting(false);
      setPrintingPaper(null);
      await syncIndex();
    }, 600);
  }

  async function swallowReceipt(receiptId: string) {
    const receipt = store.receipts.find((r) => r.id === receiptId);
    if (!receipt || machineState !== 'idle') return;

    setSwallowingIds((prev) => [...prev, receiptId]);
    setMachineState('swallowing');

    window.setTimeout(async () => {
      setMachineState('typing');
      try {
        const analysis = await provider.analyzeReceipts([receipt]);
        if (!store.selectedReceiptIds.includes(receiptId)) store.toggleSelectReceipt(receiptId);
        const doc = store.createDocumentFromAnalysis(analysis);
        store.clearSelection();
        if (!doc) {
          setMachineState('idle');
          setSwallowingIds((prev) => prev.filter((id) => id !== receiptId));
          return;
        }

        const nextDoc = clampPosition(typewriterPosRef.current.x + 20, typewriterPosRef.current.y + 140, 440, 520, board.width, board.height);
        const nextContent = toFullContent({ ...doc, x: nextDoc.x, y: nextDoc.y });
        store.updateDocument(doc.id, { x: nextDoc.x, y: nextDoc.y, content: nextContent });
        store.hideReceipt(receiptId);
        setSwallowingIds((prev) => prev.filter((id) => id !== receiptId));
        setTypingTargets((prev) => ({ ...prev, [doc.id]: nextContent }));
        setTypingDocIds((prev) => [...prev, doc.id]);
      } catch {
        setMachineState('idle');
        setSwallowingIds((prev) => prev.filter((id) => id !== receiptId));
      }
    }, 520);
  }

  async function updateDocumentFromFullText(docId: string, fullText: string) {
    const latest = useFragmentStore.getState();
    const current = latest.documents.find((d) => d.id === docId);
    if (!current) return;
    store.updateDocument(docId, parseFullContent(fullText, current));
    await persistDoc(docId);
    const next = useFragmentStore.getState().documents.find((item) => item.id === docId);
    if (next?.folderId) {
      await persistFolder(next.folderId);
    }
  }

  function applyAiSettings() {
    localStorage.setItem('fragment-os-provider-settings', JSON.stringify(editingSettings));
    setSettings(editingSettings);
    setShowAiPanel(false);
  }

  async function handleChooseStorageLocation() {
    if (isSwitchingStorage) return;

    setIsSwitchingStorage(true);
    setStorageNotice(null);

    try {
      await flushLibraryToDisk();
      const result = await chooseStorageLocation();

      if (result.canceled) return;

      if (result.error) {
        setStorageNotice(`存放位置切换失败：${result.error}`);
        return;
      }

      if (result.baseDir) {
        setStorageBaseDir(result.baseDir);
        setStorageNotice(`已切换存放位置：${result.baseDir}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '未知错误';
      setStorageNotice(`存放位置切换失败：${message}`);
    } finally {
      setIsSwitchingStorage(false);
    }
  }

  function beginReceiptDrag(id: string, event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const receipt = useFragmentStore.getState().receipts.find((item) => item.id === id);
    if (!receipt) return;
    dragStateRef.current = {
      kind: 'receipt',
      id,
      startClient: { x: event.clientX, y: event.clientY },
      origin: { x: receipt.x, y: receipt.y }
    };
  }

  function beginFolderDrag(id: string, event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const folder = useFragmentStore.getState().folders.find((item) => item.id === id);
    if (!folder) return;
    dragStateRef.current = {
      kind: 'folder',
      id,
      startClient: { x: event.clientX, y: event.clientY },
      origin: { x: folder.x, y: folder.y }
    };
  }

  function beginDocumentDrag(id: string, event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const doc = useFragmentStore.getState().documents.find((item) => item.id === id);
    if (!doc) return;
    dragStateRef.current = {
      kind: 'document',
      id,
      startClient: { x: event.clientX, y: event.clientY },
      origin: { x: doc.x, y: doc.y }
    };
  }

  function beginTypewriterDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragStateRef.current = {
      kind: 'typewriter',
      startClient: { x: event.clientX, y: event.clientY },
      origin: { x: typewriterPos.x, y: typewriterPos.y }
    };
  }

  function beginPrinterDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragStateRef.current = {
      kind: 'printer',
      startClient: { x: event.clientX, y: event.clientY },
      origin: { x: printerPos.x, y: printerPos.y }
    };
  }

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const scale = cameraRef.current.scale;
      const dx = (event.clientX - drag.startClient.x) / scale;
      const dy = (event.clientY - drag.startClient.y) / scale;

      if (drag.kind === 'typewriter') {
        const next = clampPosition(drag.origin.x + dx, drag.origin.y + dy, 480, 120, board.width, board.height);
        typewriterPosRef.current = next;
        setTypewriterPos(next);
        return;
      }

      if (drag.kind === 'printer') {
        const next = clampPosition(drag.origin.x + dx, drag.origin.y + dy, 500, 230, board.width, board.height);
        printerPosRef.current = next;
        setPrinterPos(next);
        return;
      }

      if (drag.kind === 'receipt') {
        const next = clampPosition(drag.origin.x + dx, drag.origin.y + dy, 260, 170, board.width, board.height);
        useFragmentStore.getState().moveReceipt(drag.id, next.x, next.y);
        return;
      }

      if (drag.kind === 'folder') {
        const next = clampPosition(drag.origin.x + dx, drag.origin.y + dy, 240, 160, board.width, board.height);
        useFragmentStore.getState().moveFolder(drag.id, next.x, next.y);
        return;
      }

      const next = clampPosition(drag.origin.x + dx, drag.origin.y + dy, 440, 520, board.width, board.height);
      useFragmentStore.getState().moveDocument(drag.id, next.x, next.y);
    };

    const handlePointerUp = async (event: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      dragStateRef.current = null;

      if (drag.kind === 'receipt') {
        const latest = useFragmentStore.getState().receipts.find((item) => item.id === drag.id);
        if (!latest) return;
        const point = getClientPoint(event);
        const trash = trashRef.current?.getBoundingClientRect();
        if (trash && point.x >= trash.left && point.x <= trash.right && point.y >= trash.top && point.y <= trash.bottom) {
          await removeReceiptAndSync(drag.id);
          return;
        }

        const viewportRect = viewportRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
        const typewriter = worldRectToClientRect(
          {
            x: typewriterPosRef.current.x,
            y: typewriterPosRef.current.y,
            width: 480,
            height: 120
          },
          cameraRef.current,
          viewportRect
        );
        if (typewriter && machineState === 'idle' && isWithinExpandedRect(point, typewriter, typewriterDropTolerance)) {
          await swallowReceipt(drag.id);
        }
        return;
      }

      if (drag.kind === 'folder') {
        await syncIndex();
        return;
      }

      if (drag.kind === 'document') {
        const point = getClientPoint(event);
        const trash = trashRef.current?.getBoundingClientRect();
        if (trash && point.x >= trash.left && point.x <= trash.right && point.y >= trash.top && point.y <= trash.bottom) {
          await removeDocumentAndSync(drag.id);
          return;
        }

        let droppedInFolder = false;

        for (const folder of useFragmentStore.getState().folders) {
          const el = folderRefs.current[folder.id];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom) {
            useFragmentStore.getState().assignDocumentToFolder(drag.id, folder.id);
            const latest = useFragmentStore.getState();
            const picked = latest.folders.find((item) => item.id === folder.id);
            if (picked) {
              const docs = latest.documents.filter((item) => item.folderId === folder.id || item.id === drag.id);
              await saveFolderSummary(picked, docs);
              await syncIndex();
            }
            droppedInFolder = true;
            break;
          }
        }

        if (!droppedInFolder) {
          await syncIndex();
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [board.height, board.width, machineState, printerPos.x, printerPos.y, typewriterPos.x, typewriterPos.y]);

  function handleCanvasPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 2) return;
    if (event.nativeEvent.cancelable) {
      event.preventDefault();
    }
    setIsPanning(true);
    panStartRef.current = { x: event.clientX, y: event.clientY, camX: camera.x, camY: camera.y };
  }

  function handleCanvasPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!isPanning) return;
    const dx = event.clientX - panStartRef.current.x;
    const dy = event.clientY - panStartRef.current.y;
    setCamera((prev) => ({ ...prev, x: panStartRef.current.camX + dx, y: panStartRef.current.camY + dy }));
  }

  function handleCanvasPointerUp() {
    setIsPanning(false);
  }

  function handleCanvasWheel(event: ReactWheelEvent<HTMLDivElement>) {
    if (openFolderId) return;
    const target = event.target as HTMLElement;
    if (target.closest('textarea, input, [contenteditable="true"], [data-disable-canvas-zoom="true"]')) {
      return;
    }

    if (event.nativeEvent.cancelable) {
      event.nativeEvent.preventDefault();
    }

    const rect = event.currentTarget.getBoundingClientRect();
    setCamera((prev) => {
      return nextCameraOnWheel(prev, {
        deltaX: event.deltaX,
        deltaY: event.deltaY,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        clientX: event.clientX,
        clientY: event.clientY,
        rectLeft: rect.left,
        rectTop: rect.top
      });
    });
  }

  const openedFolder = openFolderId ? store.folders.find((f) => f.id === openFolderId) ?? null : null;
  const openedDocs = openFolderId ? store.documents.filter((d) => d.folderId === openFolderId) : [];

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#e5e0d8] font-sans text-[#2c2c2c] selection:bg-[#d6caba]">
      <div ref={viewportRef} data-testid="canvas-viewport" className={`relative h-full w-full ${isPanning ? 'cursor-grabbing' : ''}`} onWheel={handleCanvasWheel} onPointerDown={handleCanvasPointerDown} onPointerMove={handleCanvasPointerMove} onPointerUp={handleCanvasPointerUp} onPointerLeave={handleCanvasPointerUp} onContextMenu={(e) => e.preventDefault()}>
        <div
          data-testid="canvas-transform"
          className="absolute left-0 top-0"
          style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`, transformOrigin: '0 0' }}
        >
          <div
            className="relative"
            style={{ width: board.width, height: board.height }}
          >
            <DesktopBackdrop />

            <motion.div
              ref={typewriterRef}
              data-testid="typewriter"
              className="absolute z-20 w-[480px] h-[120px] flex flex-col items-center"
              style={{ left: typewriterPos.x, top: typewriterPos.y }}
              data-no-canvas-pan="true"
              onPointerDown={beginTypewriterDrag}
            >
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setShowAiPanel((prev) => !prev)}
                className="absolute -right-8 top-8 h-14 w-7 rounded-r-md border border-[#5a4a37] bg-[#7a6851] text-[#f2e3ce] shadow-[0_6px_10px_rgba(0,0,0,0.25)]"
                title="AI 设置"
              >
                ⚙
              </button>
              <AnimatePresence>
                {showAiPanel && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute -top-44 left-1/2 w-[430px] -translate-x-1/2 rounded-md border border-[#bda57f] bg-[#f3e7d1] p-4 shadow-[0_20px_40px_rgba(0,0,0,0.25)]"
                  >
                    <div className="mb-2 text-[11px] font-mono font-bold text-[#6a5a47]">AI 配置卡纸</div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] font-mono text-[#5b4b38]">模式
                        <select value={editingSettings.providerType} onChange={(e) => setEditingSettings((prev) => ({ ...prev, providerType: e.target.value as ProviderSettings['providerType'] }))} className="mt-1 w-full border border-[#ccb896] bg-[#fffaf0] px-2 py-1 text-[12px]">
                          <option value="mock">本地模拟</option>
                          <option value="ollama">Ollama</option>
                          <option value="api">API</option>
                        </select>
                      </label>
                      <label className="text-[11px] font-mono text-[#5b4b38]">模型
                        <input value={editingSettings.model} onChange={(e) => setEditingSettings((prev) => ({ ...prev, model: e.target.value }))} className="mt-1 w-full border border-[#ccb896] bg-[#fffaf0] px-2 py-1 text-[12px]" />
                      </label>
                      <label className="col-span-2 text-[11px] font-mono text-[#5b4b38]">Endpoint
                        <input value={editingSettings.endpoint} onChange={(e) => setEditingSettings((prev) => ({ ...prev, endpoint: e.target.value }))} className="mt-1 w-full border border-[#ccb896] bg-[#fffaf0] px-2 py-1 text-[12px]" />
                      </label>
                      <label className="col-span-2 text-[11px] font-mono text-[#5b4b38]">API Key
                        <input value={editingSettings.apiKey} onChange={(e) => setEditingSettings((prev) => ({ ...prev, apiKey: e.target.value }))} className="mt-1 w-full border border-[#ccb896] bg-[#fffaf0] px-2 py-1 text-[12px]" />
                      </label>
                    </div>
                    <div className="mt-3 flex justify-end gap-2">
                      <button onClick={() => setShowAiPanel(false)} className="rounded bg-[#d6c4a9] px-3 py-1 text-[11px] font-mono text-[#5f4f3d]">取消</button>
                      <button onClick={applyAiSettings} className="rounded bg-[#7d5f3f] px-3 py-1 text-[11px] font-mono text-[#fff8e7]">保存</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="w-[420px] h-[60px] bg-[#2a2d34] rounded-t-xl shadow-[0_15px_30px_rgba(0,0,0,0.3)] border-t border-[#4a4d54] flex justify-center items-end pb-2 relative z-20">
                <div className="w-[360px] h-[8px] bg-[#111] rounded-full flex items-center justify-center"><div className="w-[340px] h-[2px] bg-black/80" /></div>
                <div className="absolute right-6 top-4 flex items-center gap-2"><div className={`w-2 h-2 rounded-full ${machineState === 'idle' ? 'bg-green-500' : machineState === 'swallowing' ? 'bg-yellow-500' : 'bg-red-500 animate-pulse'} shadow-sm`} /><span className="text-[9px] font-mono text-[#888] tracking-widest uppercase">{machineState}</span></div>
              </div>
              <div className="w-[480px] h-[60px] bg-[#1e2025] rounded-b-3xl shadow-[0_20px_40px_rgba(0,0,0,0.4)] border-t-[4px] border-[#111] z-30 flex items-center justify-center"><span className="text-[#333] font-mono text-[10px] tracking-[0.3em] font-bold">THE AI TYPEWRITER</span></div>
            </motion.div>

            <motion.div
              data-testid="printer"
              className="absolute z-30 w-[500px]"
              style={{ left: printerPos.x, top: printerPos.y }}
              data-no-canvas-pan="true"
              onPointerDown={beginPrinterDrag}
            >
              <div className="bg-gradient-to-b from-[#8ddd3c] to-[#76bf31] p-6 rounded-[32px] shadow-[0_20px_40px_rgba(102,153,40,0.2),inset_0_2px_0_rgba(255,255,255,0.3)] border border-[#5b8d1e]">
                <div className="flex justify-between items-center mb-3 px-2"><div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-[#ff684f]" /><span className="text-[10px] font-mono font-bold text-[#365b18]">INPUT BUFFER</span></div><span className="text-[10px] font-mono text-[#365b18]">{draft.length}/140</span></div>
                <textarea onPointerDown={(e) => e.stopPropagation()} value={draft} onChange={(e) => setDraft(e.target.value.slice(0, 140))} placeholder={prompts[0]} className="w-full h-[80px] bg-[#0a120b] text-[#41a243] font-mono text-[16px] p-4 rounded-xl resize-none outline-none shadow-[inset_0_0_20px_rgba(44,105,33,0.2)] placeholder:text-[#244d1f]" data-disable-canvas-zoom="true" />
                <div className="flex justify-end mt-4"><button onPointerDown={(e) => e.stopPropagation()} onClick={() => void handlePrint()} disabled={!draft.trim() || isPrinting} className="px-8 py-3 bg-[#ff6d1d] text-[#4a1c03] font-black tracking-widest rounded-xl shadow-[0_6px_0_#d85a12] active:translate-y-[6px] active:shadow-none transition-all disabled:opacity-50">PRINT</button></div>
              </div>
              <AnimatePresence>
                {printingPaper && (
                  <motion.div
                    key={printingPaper.text}
                    data-testid="printer-output-paper"
                    initial={{ opacity: 0.7, height: 18, y: -8 }}
                    animate={{ opacity: 1, height: 170, y: 0 }}
                    exit={{ opacity: 0, height: 0, y: 12 }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                    className="pointer-events-none absolute left-1/2 top-[178px] z-0 w-[260px] -translate-x-1/2 overflow-hidden rounded-b-sm bg-white px-4 pt-4 shadow-[0_18px_30px_rgba(0,0,0,0.18)]"
                  >
                    <div className="flex justify-between border-b border-dashed border-[#d9d4ca] pb-2 text-[9px] font-mono text-[#9b927f]">
                      <span>THERMAL PRINT</span>
                      <span>OUTPUT</span>
                    </div>
                    <p className="pt-3 font-mono text-[13px] leading-relaxed text-[#37322a]">{printingPaper.text}</p>
                    <div className="absolute inset-x-0 bottom-0 h-3 bg-white" style={{ clipPath: 'polygon(0 0, 5% 100%, 10% 0, 15% 100%, 20% 0, 25% 100%, 30% 0, 35% 100%, 40% 0, 45% 100%, 50% 0, 55% 100%, 60% 0, 65% 100%, 70% 0, 75% 100%, 80% 0, 85% 100%, 90% 0, 95% 100%, 100% 0)' }} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {store.folders.map((folder) => {
              const docCount = store.documents.filter((d) => d.folderId === folder.id).length;
              return (
                <motion.div
                  key={folder.id}
                  data-testid={`folder-${folder.id}`}
                  ref={(el) => {
                    folderRefs.current[folder.id] = el;
                  }}
                  initial={false}
                  transition={{ type: 'tween', duration: 0.02 }}
                  whileHover={{ scale: 1.02 }}
                  onDoubleClick={() => setOpenFolderId(folder.id)}
                  className="absolute z-10 w-[240px] h-[160px] cursor-pointer"
                  style={{ left: folder.x, top: folder.y }}
                  data-no-canvas-pan="true"
                  onPointerDown={(event) => beginFolderDrag(folder.id, event)}
                >
                  <div className="absolute top-0 left-[10px] w-[80px] h-[20px] bg-[#cba372] rounded-t-md border-t border-x border-[#b58b56]" />
                  <div className="absolute top-[18px] w-full h-[142px] bg-[#dcb484] rounded-md shadow-[0_10px_20px_rgba(0,0,0,0.15)] border border-[#c29b69] flex items-center justify-center">
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 w-[160px] h-[30px] bg-[#f4f0cb] shadow-sm rotate-[2deg] flex items-center justify-center border-y border-[#e0dcbd] opacity-90"><span className="font-mono text-[13px] font-bold text-[#4a4538] uppercase truncate px-2">{folder.name}</span></div>
                    <div className="absolute bottom-3 right-4 w-12 h-12 border-2 border-red-600/60 rounded-full flex flex-col items-center justify-center rotate-[-15deg] opacity-70"><span className="text-[8px] text-red-600/80 font-bold">DOCS</span><span className="text-[14px] text-red-600/80 font-black">{docCount}</span></div>
                  </div>
                </motion.div>
              );
            })}

            <div ref={trashRef} className="absolute bottom-10 right-10 w-[120px] h-[140px] border-2 border-dashed border-[#a89f91] rounded-lg flex flex-col items-center justify-center opacity-50 hover:opacity-100 transition-opacity cursor-pointer"><span className="text-4xl mb-2">🗑️</span><span className="text-[10px] font-bold text-[#8b7355] font-mono text-center">拖入销毁</span></div>

            <AnimatePresence>
              {store.receipts.filter((r) => !r.hidden && !swallowingIds.includes(r.id)).map((receipt) => (
                <motion.div
                  key={receipt.id}
                  data-testid={`receipt-${receipt.id}`}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'tween', duration: 0.02 }}
                  whileHover={{ scale: 1.05 }}
                  className="absolute z-40 cursor-grab shadow-[0_10px_20px_rgba(0,0,0,0.08)] bg-white border-t-4 border-[#ff9157] w-[260px] p-5 pb-8 rounded-sm select-none"
                  style={{ left: receipt.x, top: receipt.y }}
                  data-no-canvas-pan="true"
                  onPointerDown={(event) => beginReceiptDrag(receipt.id, event)}
                >
                  <button
                    type="button"
                    aria-label={`删除小票 ${receipt.id}`}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                    }}
                    onClick={() => {
                      void removeReceiptAndSync(receipt.id);
                    }}
                    className="absolute right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-[#d6c4b6] bg-[#fff6ea] text-[12px] text-[#8b6f50] shadow-sm transition hover:bg-[#f7ead9]"
                  >
                    ×
                  </button>
                  <div className="flex justify-between text-[#b3b3b3] text-[10px] font-bold mb-3 border-b border-dashed border-[#e0e0e0] pb-2"><span>FRAGMENT</span><span>#{receipt.id.slice(-4)}</span></div>
                  <p className="text-[15px] font-medium leading-relaxed text-[#3a3a3a]">{receipt.text}</p>
                  <div className="absolute inset-x-0 bottom-0 h-3 bg-white" style={{ clipPath: 'polygon(0 0, 5% 100%, 10% 0, 15% 100%, 20% 0, 25% 100%, 30% 0, 35% 100%, 40% 0, 45% 100%, 50% 0, 55% 100%, 60% 0, 65% 100%, 70% 0, 75% 100%, 80% 0, 85% 100%, 90% 0, 95% 100%, 100% 0)' }} />
                </motion.div>
              ))}
            </AnimatePresence>

            <AnimatePresence>
              {store.documents.filter((d) => !d.folderId).map((doc) => (
                <StreamingDocument
                  key={doc.id}
                  doc={doc}
                  fullContent={typingDocIds.includes(doc.id) ? typingTargets[doc.id] ?? getDocumentContent(doc) : getDocumentContent(doc)}
                  isTyping={typingDocIds.includes(doc.id)}
                  onFinish={async (finalText) => {
                    setMachineState('idle');
                    setTypingDocIds((prev) => prev.filter((id) => id !== doc.id));
                    setTypingTargets((prev) => {
                      const next = { ...prev };
                      delete next[doc.id];
                      return next;
                    });
                    await updateDocumentFromFullText(doc.id, finalText);
                  }}
                  onContentChange={(val) => {
                    void updateDocumentFromFullText(doc.id, val);
                  }}
                  onDelete={() => {
                    void removeDocumentAndSync(doc.id);
                  }}
                  onStartDrag={(event) => beginDocumentDrag(doc.id, event)}
                />
              ))}
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence>
          {openedFolder && (
            <FolderReaderModal
              folder={openedFolder}
              docs={openedDocs}
              receipts={store.receipts}
              onClose={() => setOpenFolderId(null)}
              onChooseStorageLocation={() => {
                void handleChooseStorageLocation();
              }}
              onUpdateDoc={(id, val) => {
                void updateDocumentFromFullText(id, val);
              }}
              onDeleteDoc={(id) => {
                void removeDocumentAndSync(id);
              }}
              onUpdateFolderName={(val) => {
                store.renameFolder(openedFolder.id, val.toUpperCase());
                void syncIndex();
              }}
              storageBaseDir={storageBaseDir}
              isSwitchingStorage={isSwitchingStorage}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {storageNotice && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="absolute right-6 top-6 z-[130] max-w-[520px] rounded border border-[#c8b18d] bg-[#fff5e4] px-4 py-2 text-[11px] font-mono text-[#5d4b36] shadow-[0_14px_28px_rgba(0,0,0,0.18)]"
            >
              {storageNotice}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[70] rounded bg-black/55 px-3 py-1 text-[11px] font-mono text-[#efe5d0]">
          画布拖拽平移 | 滚轮缩放 ({camera.scale.toFixed(2)}x)
        </div>
      </div>
    </div>
  );
}

function DesktopBackdrop() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_12%,rgba(255,255,255,0.24),transparent_24%),linear-gradient(180deg,#e8e2d9_0%,#dfd7cc_100%)]" />
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #746a5e 0.8px, transparent 0.8px)', backgroundSize: '18px 18px' }} />
    </>
  );
}

function StreamingDocument({
  doc,
  fullContent,
  isTyping,
  onFinish,
  onContentChange,
  onDelete,
  onStartDrag
}: {
  doc: DocumentModel;
  fullContent: string;
  isTyping: boolean;
  onFinish: (finalText: string) => void;
  onContentChange: (val: string) => void;
  onDelete: () => void;
  onStartDrag: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const finishRef = useRef(onFinish);
  const [displayedText, setDisplayedText] = useState(isTyping ? '' : fullContent);

  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    if (!isTyping) {
      setDisplayedText(fullContent);
      return;
    }

    setDisplayedText('');
    const textArray = fullContent.split('');
    let currentIndex = 0;

    const interval = window.setInterval(() => {
      if (currentIndex < textArray.length - 1) {
        setDisplayedText((prev) => prev + textArray[currentIndex]);
        currentIndex += 1;
      } else {
        window.clearInterval(interval);
        finishRef.current(fullContent);
      }
    }, 14);

    return () => window.clearInterval(interval);
  }, [isTyping, fullContent]);

  return (
    <motion.div
      initial={{ opacity: 0, scaleY: 0.2, transformOrigin: 'top center' }}
      animate={{ opacity: 1, scaleY: 1 }}
      exit={{ scale: 0.2, opacity: 0, transition: { duration: 0.4 } }}
      transition={{ type: 'tween', duration: 0.02 }}
      className="absolute z-20 w-[440px] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] flex flex-col bg-[#fbf8f1] rounded-sm"
      style={{ left: doc.x, top: doc.y, minHeight: isTyping ? 'auto' : '500px' }}
      data-no-canvas-pan="true"
    >
      <div className="absolute top-0 left-0 w-full h-[30px] cursor-grab active:cursor-grabbing flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity z-30" onPointerDown={(e) => !isTyping && onStartDrag(e)}><div className="w-[150px] h-[8px] rounded-full bg-gradient-to-b from-[#e2e0d9] to-[#c2bfb8] shadow-sm border border-[#a8a59f]" /></div>
      <div className="flex-1 p-8 pt-6">
        <div className="w-full flex justify-between items-center pb-4 mb-4 border-b border-[#e5dfd3]">
          <div className="w-8 h-8 rounded-full border border-[#d6caba] flex items-center justify-center"><span className="text-xs">📎</span></div>
          <div className="flex items-center gap-2">
            {!isTyping && (
              <button
                type="button"
                aria-label={`删除文档 ${doc.id}`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={onDelete}
                className="rounded-full border border-[#d6c4b6] bg-[#fff6ea] px-2 py-1 text-[11px] text-[#8b6f50] shadow-sm transition hover:bg-[#f7ead9]"
              >
                删除
              </button>
            )}
            <span className="text-[10px] text-[#a89f91] font-mono tracking-widest px-2 py-1 bg-[#f4f0e6] rounded-sm">{isTyping ? 'PRINTING...' : 'READY TO ARCHIVE'}</span>
          </div>
        </div>
        {isTyping ? (
          <div data-testid="typing-document-body" className="w-full font-mono text-[14px] leading-[1.8] text-[#332f2a] whitespace-pre-wrap">{displayedText}<motion.span animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 0.8 }} className="inline-block w-2 h-[1em] bg-[#332f2a] ml-1 align-middle" /></div>
        ) : (
          <textarea onPointerDown={(e) => e.stopPropagation()} value={fullContent} onChange={(e) => onContentChange(e.target.value)} className="w-full h-[400px] bg-transparent resize-none outline-none font-mono text-[14px] leading-[1.8] text-[#332f2a]" spellCheck={false} data-disable-canvas-zoom="true" />
        )}
      </div>
      <div className="absolute inset-x-0 bottom-[-5px] h-3 bg-[#fbf8f1]" style={{ clipPath: 'polygon(0 0, 2% 100%, 4% 0, 6% 100%, 8% 0, 10% 100%, 12% 0, 14% 100%, 16% 0, 18% 100%, 20% 0, 22% 100%, 24% 0, 26% 100%, 28% 0, 30% 100%, 32% 0, 34% 100%, 36% 0, 38% 100%, 40% 0, 42% 100%, 44% 0, 46% 100%, 48% 0, 50% 100%, 52% 0, 54% 100%, 56% 0, 58% 100%, 60% 0, 62% 100%, 64% 0, 66% 100%, 68% 0, 70% 100%, 72% 0, 74% 100%, 76% 0, 78% 100%, 80% 0, 82% 100%, 84% 0, 86% 100%, 88% 0, 90% 100%, 92% 0, 94% 100%, 96% 0, 98% 100%, 100% 0)' }} />
    </motion.div>
  );
}

function FolderReaderModal({
  folder,
  docs,
  receipts,
  onClose,
  onChooseStorageLocation,
  onUpdateDoc,
  onDeleteDoc,
  onUpdateFolderName,
  storageBaseDir,
  isSwitchingStorage
}: {
  folder: FolderRecord;
  docs: DocumentModel[];
  receipts: Receipt[];
  onClose: () => void;
  onChooseStorageLocation: () => void;
  onUpdateDoc: (id: string, val: string) => void;
  onDeleteDoc: (id: string) => void;
  onUpdateFolderName: (val: string) => void;
  storageBaseDir: string;
  isSwitchingStorage: boolean;
}) {
  const [activeDocId, setActiveDocId] = useState<string | null>(docs[0]?.id || null);
  const [isEditingName, setIsEditingName] = useState(false);

  useEffect(() => {
    if (!docs.find((d) => d.id === activeDocId)) setActiveDocId(docs[0]?.id || null);
  }, [docs, activeDocId]);

  const activeDoc = docs.find((d) => d.id === activeDocId) || null;

  return (
    <motion.div initial={{ opacity: 0, scale: 0.95, y: 50 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 50 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-10">
      <div className="relative w-full max-w-[1200px] h-[800px] bg-[#dcb484] rounded-xl shadow-[0_40px_80px_rgba(0,0,0,0.4)] border border-[#b58b56] flex overflow-hidden">
        <div className="w-1/2 h-full p-8 overflow-y-auto bg-[#e4c298] custom-scrollbar">
          <div className="flex justify-between items-end mb-8 border-b border-[#cba372] pb-4">
            <div className="flex flex-col">
              <span className="text-xs text-[#a67c4d] font-mono mb-1">FOLDER REF: {folder.id.toUpperCase()}</span>
              {isEditingName ? (
                <input autoFocus type="text" value={folder.name} onChange={(e) => onUpdateFolderName(e.target.value.toUpperCase())} onBlur={() => setIsEditingName(false)} onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)} className="bg-[#f4f0cb] px-2 py-1 outline-none font-mono text-2xl font-bold text-[#4a4538] border-y border-[#e0dcbd]" />
              ) : (
                <h2 onDoubleClick={() => setIsEditingName(true)} className="font-mono text-2xl font-bold text-[#4a4538] cursor-text bg-[#f4f0cb] px-2 py-1 border-y border-[#e0dcbd] relative inline-block">{folder.name}</h2>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="设置存放位置"
                title={storageBaseDir ? `设置存放位置\n当前: ${storageBaseDir}` : '设置存放位置'}
                onClick={onChooseStorageLocation}
                disabled={isSwitchingStorage}
                className="flex h-10 w-10 items-center justify-center rounded-md border border-[#8c6740] bg-[#f0dfc5] text-[14px] font-bold text-[#684a2e] shadow-[0_4px_0_#b18657] transition enabled:active:translate-y-[4px] enabled:active:shadow-none disabled:cursor-wait disabled:opacity-70"
              >
                档
              </button>
              <button onClick={onClose} className="px-4 py-2 bg-[#5c472d] text-[#e4c298] font-bold font-mono text-sm rounded shadow-[0_4px_0_#43331f] active:translate-y-[4px] active:shadow-none transition-all">合拢卷宗</button>
            </div>
          </div>

          {docs.length === 0 ? (
            <div className="flex items-center justify-center h-[50%] opacity-50 font-mono text-[#5c472d]">左侧原料堆暂无数据...</div>
          ) : (
            <div className="flex flex-col gap-6 pb-12">
              {docs.map((doc) => {
                const group = folder.receiptGroups.find((item) => item.documentId === doc.id);
                const relatedReceipts = receipts.filter((r) => (group?.receiptIds ?? doc.linkedReceiptIds).includes(r.id));
                const snapshots = (group?.receiptSnapshots ?? []).map((item) => ({ id: item.id, text: item.text }));
                const rendered = relatedReceipts.length > 0 ? relatedReceipts.map((r) => ({ id: r.id, text: r.text })) : snapshots;
                return (
                  <div key={doc.id} onClick={() => setActiveDocId(doc.id)} className="relative cursor-pointer transition-all duration-300 hover:translate-x-2">
                    <div className="pl-4 pt-2">
                      {rendered.length > 0 ? rendered.map((r, idx) => (
                        <div key={r.id} className="relative bg-white p-4 pb-6 w-[80%] rounded-sm shadow-md border-t-4 border-[#ff9157]" style={{ marginTop: idx === 0 ? '0' : '-25px', transform: `rotate(${idx % 2 === 0 ? 1 : -1}deg)`, zIndex: 10 - idx }}>
                          <div className="text-[9px] font-bold text-[#b3b3b3] mb-2 border-b border-dashed border-[#e0e0e0] pb-1 flex justify-between"><span>FRAGMENT</span><span>#{r.id.slice(-4)}</span></div>
                          <p className="text-[13px] text-[#333] line-clamp-3 leading-relaxed">{r.text}</p>
                        </div>
                      )) : <div className="bg-white/50 p-4 border border-dashed border-[#cba372] text-[#8c673b] text-sm">关联的原片已被销毁</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="w-1/2 h-full p-10 bg-[#dfb88e] flex items-center justify-center shadow-[-10px_0_20px_rgba(0,0,0,0.1)] relative z-20">
          {activeDoc ? (
            <motion.div key={activeDoc.id} initial={{ opacity: 0, x: 20, rotateY: -10 }} animate={{ opacity: 1, x: 0, rotateY: 0 }} className="w-full max-w-[480px] h-[90%] bg-[#fbf8f1] shadow-[0_20px_50px_rgba(0,0,0,0.2)] flex flex-col relative">
              <div className="flex items-center justify-end px-10 pt-8">
                <button
                  type="button"
                  aria-label={`删除文档 ${activeDoc.id}`}
                  onClick={() => onDeleteDoc(activeDoc.id)}
                  className="rounded-full border border-[#d6c4b6] bg-[#fff6ea] px-3 py-1 text-[12px] text-[#8b6f50] shadow-sm transition hover:bg-[#f7ead9]"
                >
                  删除文档
                </button>
              </div>
              <div className="flex-1 p-10 pt-6 flex flex-col"><textarea value={getDocumentContent(activeDoc)} onChange={(e) => onUpdateDoc(activeDoc.id, e.target.value)} className="w-full flex-1 bg-transparent resize-none outline-none font-mono text-[15px] leading-[1.8] text-[#332f2a] custom-scrollbar" spellCheck={false} data-disable-canvas-zoom="true" /></div>
            </motion.div>
          ) : (
            <div className="text-[#a68662] font-mono tracking-widest">当前卷宗为空</div>
          )}
        </div>
      </div>
    </motion.div>
  );
}


