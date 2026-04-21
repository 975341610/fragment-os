# Fragment OS Electron Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an Electron desktop app that keeps the retro-neumorphic demo style while adding module 1-3 workflow, mock AI structuring, and Markdown dual persistence.

**Architecture:** The renderer is split into focused React feature/components/domain/service files. The main process owns Markdown persistence and exposes a narrow IPC API. AI generation is provider-driven, starting with `MockAIProvider` and leaving extension points for Ollama/API providers.

**Tech Stack:** Electron, Vite, React, TypeScript, TailwindCSS, Framer Motion, Zustand, Node `fs/promises`.

---

### Task 1: Scaffold Electron + React + TypeScript Project

**Files:**
- Create: `C:/AI/x/package.json`
- Create: `C:/AI/x/tsconfig.json`
- Create: `C:/AI/x/tsconfig.node.json`
- Create: `C:/AI/x/vite.config.ts`
- Create: `C:/AI/x/tailwind.config.cjs`
- Create: `C:/AI/x/postcss.config.cjs`
- Create: `C:/AI/x/index.html`
- Create: `C:/AI/x/src/main/main.ts`
- Create: `C:/AI/x/src/main/preload.ts`
- Create: `C:/AI/x/src/renderer/main.tsx`
- Create: `C:/AI/x/src/renderer/index.css`
- Create: `C:/AI/x/src/renderer/App.tsx`
- Create: `C:/AI/x/tests/smoke/project-structure.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// C:/AI/x/tests/smoke/project-structure.test.ts
import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

describe('project scaffold', () => {
  test('has electron entry files', () => {
    expect(existsSync('src/main/main.ts')).toBe(true);
    expect(existsSync('src/main/preload.ts')).toBe(true);
    expect(existsSync('src/renderer/main.tsx')).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/smoke/project-structure.test.ts`
Expected: FAIL with missing files.

- [ ] **Step 3: Write minimal implementation**

```json
// C:/AI/x/package.json (key parts)
{
  "scripts": {
    "dev": "concurrently \"vite\" \"wait-on tcp:5173 && electron .\"",
    "build": "vite build",
    "test": "vitest run"
  }
}
```

```ts
// C:/AI/x/src/main/main.ts
import { app, BrowserWindow } from 'electron';
import path from 'node:path';

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js')
    }
  });
  win.loadURL('http://localhost:5173');
}

app.whenReady().then(createWindow);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/smoke/project-structure.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.json tsconfig.node.json vite.config.ts tailwind.config.cjs postcss.config.cjs index.html src/main/main.ts src/main/preload.ts src/renderer/main.tsx src/renderer/index.css src/renderer/App.tsx tests/smoke/project-structure.test.ts
git commit -m "chore: scaffold electron react typescript app"
```

### Task 2: Split Demo into Domain + Components + Feature Store

**Files:**
- Create: `C:/AI/x/src/renderer/domain/fragment/types.ts`
- Create: `C:/AI/x/src/renderer/features/fragment-os/state/useFragmentStore.ts`
- Create: `C:/AI/x/src/renderer/components/shared/DesktopBackground.tsx`
- Create: `C:/AI/x/src/renderer/components/printer/ThermalPrinter.tsx`
- Create: `C:/AI/x/src/renderer/components/receipt/ReceiptCard.tsx`
- Create: `C:/AI/x/src/renderer/features/fragment-os/FragmentOSPage.tsx`
- Modify: `C:/AI/x/src/renderer/App.tsx`
- Test: `C:/AI/x/tests/unit/store.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// C:/AI/x/tests/unit/store.test.ts
import { describe, expect, test } from 'vitest';
import { createReceiptId } from '../../src/renderer/features/fragment-os/state/useFragmentStore';

describe('fragment store', () => {
  test('creates incrementing receipt ids', () => {
    const first = createReceiptId(9058);
    const second = createReceiptId(9059);
    expect(first).toBe('9059');
    expect(second).toBe('9060');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/unit/store.test.ts`
Expected: FAIL with missing export/module.

- [ ] **Step 3: Write minimal implementation**

```ts
// C:/AI/x/src/renderer/domain/fragment/types.ts
export type Zone = '收件区' | '聚类区' | '归档区';

export type Receipt = {
  id: string;
  text: string;
  time: string;
  x: number;
  y: number;
  rotation: number;
  pinned?: boolean;
  zone: Zone;
};
```

```ts
// C:/AI/x/src/renderer/features/fragment-os/state/useFragmentStore.ts
export const createReceiptId = (current: number) => String(current + 1);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/unit/store.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/domain/fragment/types.ts src/renderer/features/fragment-os/state/useFragmentStore.ts src/renderer/components/shared/DesktopBackground.tsx src/renderer/components/printer/ThermalPrinter.tsx src/renderer/components/receipt/ReceiptCard.tsx src/renderer/features/fragment-os/FragmentOSPage.tsx src/renderer/App.tsx tests/unit/store.test.ts
git commit -m "refactor: split fragment ui into feature modules"
```

### Task 3: Add AI Typewriter with Mock Streaming Provider

**Files:**
- Create: `C:/AI/x/src/renderer/services/ai/types.ts`
- Create: `C:/AI/x/src/renderer/services/ai/providers/MockAIProvider.ts`
- Create: `C:/AI/x/src/renderer/components/typewriter/AITypewriter.tsx`
- Create: `C:/AI/x/src/renderer/components/document/DocumentSheet.tsx`
- Modify: `C:/AI/x/src/renderer/features/fragment-os/state/useFragmentStore.ts`
- Test: `C:/AI/x/tests/unit/mock-ai-provider.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// C:/AI/x/tests/unit/mock-ai-provider.test.ts
import { describe, expect, test } from 'vitest';
import { MockAIProvider } from '../../src/renderer/services/ai/providers/MockAIProvider';

describe('MockAIProvider', () => {
  test('returns structured sections', async () => {
    const provider = new MockAIProvider();
    const result = await provider.analyzeReceipts([{ id: '1', text: '做一个复古灵感收集器', time: '09:00', x: 0, y: 0, rotation: 0, zone: '收件区' }]);
    expect(result.structuredSummary.length).toBeGreaterThan(0);
    expect(result.promptTemplate).toContain('你是一个');
    expect(result.actionSteps.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/unit/mock-ai-provider.test.ts`
Expected: FAIL with missing provider.

- [ ] **Step 3: Write minimal implementation**

```ts
// C:/AI/x/src/renderer/services/ai/types.ts
export type AIAnalysis = {
  keywords: string[];
  structuredSummary: string;
  actionSteps: string[];
  promptTemplate: string;
};

export interface AIProvider {
  analyzeReceipts(input: { text: string }[]): Promise<AIAnalysis>;
}
```

```ts
// C:/AI/x/src/renderer/services/ai/providers/MockAIProvider.ts
import type { AIAnalysis, AIProvider } from '../types';

export class MockAIProvider implements AIProvider {
  async analyzeReceipts(input: { text: string }[]): Promise<AIAnalysis> {
    const joined = input.map((item) => item.text).join('；');
    return {
      keywords: ['灵感', '结构化', '执行'],
      structuredSummary: `你当前的核心想法是：${joined}`,
      actionSteps: ['整理目标', '拆解子任务', '安排优先级'],
      promptTemplate: `你是一个产品策略助手。请基于以下素材输出结构化建议：${joined}`
    };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/unit/mock-ai-provider.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/services/ai/types.ts src/renderer/services/ai/providers/MockAIProvider.ts src/renderer/components/typewriter/AITypewriter.tsx src/renderer/components/document/DocumentSheet.tsx src/renderer/features/fragment-os/state/useFragmentStore.ts tests/unit/mock-ai-provider.test.ts
git commit -m "feat: add typewriter mock ai structured document flow"
```

### Task 4: Implement Folder System (收纳与展开检阅)

**Files:**
- Create: `C:/AI/x/src/renderer/components/folder/FolderCard.tsx`
- Create: `C:/AI/x/src/renderer/components/folder/FolderModal.tsx`
- Modify: `C:/AI/x/src/renderer/features/fragment-os/state/useFragmentStore.ts`
- Modify: `C:/AI/x/src/renderer/features/fragment-os/FragmentOSPage.tsx`
- Test: `C:/AI/x/tests/unit/folder-mapping.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// C:/AI/x/tests/unit/folder-mapping.test.ts
import { describe, expect, test } from 'vitest';
import { mapDocumentToFolder } from '../../src/renderer/features/fragment-os/state/useFragmentStore';

describe('folder mapping', () => {
  test('maps document and linked receipts into folder record', () => {
    const result = mapDocumentToFolder('folder-a', 'doc-1', ['r-1', 'r-2']);
    expect(result.folderId).toBe('folder-a');
    expect(result.documentId).toBe('doc-1');
    expect(result.receiptIds.length).toBe(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/unit/folder-mapping.test.ts`
Expected: FAIL with missing function.

- [ ] **Step 3: Write minimal implementation**

```ts
// C:/AI/x/src/renderer/features/fragment-os/state/useFragmentStore.ts
export const mapDocumentToFolder = (folderId: string, documentId: string, receiptIds: string[]) => ({
  folderId,
  documentId,
  receiptIds
});
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/unit/folder-mapping.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/components/folder/FolderCard.tsx src/renderer/components/folder/FolderModal.tsx src/renderer/features/fragment-os/state/useFragmentStore.ts src/renderer/features/fragment-os/FragmentOSPage.tsx tests/unit/folder-mapping.test.ts
git commit -m "feat: add folder collect and review modal workflow"
```

### Task 5: Add Markdown Persistence in Main Process via IPC

**Files:**
- Create: `C:/AI/x/src/main/ipc/fragmentIpc.ts`
- Create: `C:/AI/x/src/main/storage/markdown/path.ts`
- Create: `C:/AI/x/src/main/storage/markdown/writeDocumentMd.ts`
- Create: `C:/AI/x/src/main/storage/markdown/writeFolderSummaryMd.ts`
- Create: `C:/AI/x/src/main/storage/markdown/writeIndexMd.ts`
- Modify: `C:/AI/x/src/main/main.ts`
- Modify: `C:/AI/x/src/main/preload.ts`
- Create: `C:/AI/x/src/renderer/services/persistence/markdownClient.ts`
- Test: `C:/AI/x/tests/unit/markdown-writer.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// C:/AI/x/tests/unit/markdown-writer.test.ts
import { describe, expect, test } from 'vitest';
import { buildDocumentMarkdown } from '../../src/main/storage/markdown/writeDocumentMd';

describe('markdown writer', () => {
  test('contains required sections', () => {
    const md = buildDocumentMarkdown({
      id: 'doc-1',
      title: '测试文档',
      keywords: ['A'],
      structuredSummary: 'summary',
      actionSteps: ['step'],
      promptTemplate: 'prompt',
      linkedReceiptIds: ['r-1'],
      folderId: 'f-1',
      createdAt: '2026-04-17T00:00:00.000Z'
    });

    expect(md).toContain('## 高频词汇');
    expect(md).toContain('## 任务拆分');
    expect(md).toContain('## AI 提示词');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/unit/markdown-writer.test.ts`
Expected: FAIL with missing writer.

- [ ] **Step 3: Write minimal implementation**

```ts
// C:/AI/x/src/main/storage/markdown/writeDocumentMd.ts (key function)
export function buildDocumentMarkdown(input: {
  id: string;
  title: string;
  keywords: string[];
  structuredSummary: string;
  actionSteps: string[];
  promptTemplate: string;
  linkedReceiptIds: string[];
  folderId?: string;
  createdAt: string;
}) {
  return `# ${input.title}\n\n## 高频词汇\n${input.keywords.map((k) => `- ${k}`).join('\n')}\n\n## 结构化提炼\n${input.structuredSummary}\n\n## 任务拆分\n${input.actionSteps.map((s) => `- [ ] ${s}`).join('\n')}\n\n## AI 提示词\n\`\`\`\n${input.promptTemplate}\n\`\`\`\n\n## 元数据\n- documentId: ${input.id}\n- linkedReceiptIds: ${input.linkedReceiptIds.join(', ')}\n- folderId: ${input.folderId ?? '未归档'}\n- createdAt: ${input.createdAt}\n`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/unit/markdown-writer.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/main/ipc/fragmentIpc.ts src/main/storage/markdown/path.ts src/main/storage/markdown/writeDocumentMd.ts src/main/storage/markdown/writeFolderSummaryMd.ts src/main/storage/markdown/writeIndexMd.ts src/main/main.ts src/main/preload.ts src/renderer/services/persistence/markdownClient.ts tests/unit/markdown-writer.test.ts
git commit -m "feat: persist documents and folder summaries as markdown"
```

### Task 6: End-to-End Wiring + Verification

**Files:**
- Modify: `C:/AI/x/src/renderer/features/fragment-os/FragmentOSPage.tsx`
- Modify: `C:/AI/x/src/renderer/features/fragment-os/state/useFragmentStore.ts`
- Modify: `C:/AI/x/src/renderer/components/folder/FolderModal.tsx`
- Test: `C:/AI/x/tests/e2e/flow-scenario.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// C:/AI/x/tests/e2e/flow-scenario.test.ts
import { describe, expect, test } from 'vitest';
import { canGenerateDocumentFromReceipts } from '../../src/renderer/features/fragment-os/state/useFragmentStore';

describe('flow scenario', () => {
  test('requires at least one selected receipt before generation', () => {
    expect(canGenerateDocumentFromReceipts([])).toBe(false);
    expect(canGenerateDocumentFromReceipts(['r-1'])).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/e2e/flow-scenario.test.ts`
Expected: FAIL with missing function.

- [ ] **Step 3: Write minimal implementation**

```ts
// C:/AI/x/src/renderer/features/fragment-os/state/useFragmentStore.ts
export const canGenerateDocumentFromReceipts = (ids: string[]) => ids.length > 0;
```

- [ ] **Step 4: Run full verification**

Run: `npm run test`
Expected: PASS all tests.

Run: `npm run build`
Expected: PASS with generated `dist` output.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/features/fragment-os/FragmentOSPage.tsx src/renderer/features/fragment-os/state/useFragmentStore.ts src/renderer/components/folder/FolderModal.tsx tests/e2e/flow-scenario.test.ts
git commit -m "feat: wire full fragment capture-process-archive flow"
```

## Self-Review Notes

1. Spec coverage: covered module 1-3 interactions, Chinese zone naming, mock AI, markdown dual persistence, and extension-ready provider interface.
2. Placeholder scan: no TODO/TBD placeholders in tasks.
3. Type consistency: `Receipt`/`Document`/`Folder` and provider signatures are consistent across tasks.
