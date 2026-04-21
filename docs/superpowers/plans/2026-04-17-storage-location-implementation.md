# Fragment OS 存放位置切换 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a folder-modal storage-location button that lets users choose a new local Markdown repository root and safely migrate current data.

**Architecture:** Keep renderer responsibilities thin. The main process owns storage-root configuration, directory selection, and migration. The renderer only requests the change and displays the result. All Markdown writers continue to depend on one shared path resolver.

**Tech Stack:** Electron, React, TypeScript, Vitest, Node `fs/promises`, Electron IPC, Electron dialog.

---

### Task 1: Cover Storage Root Configuration and Migration

**Files:**
- Create: `C:/AI/x/src/main/storage/markdown/storageLocation.ts`
- Test: `C:/AI/x/tests/unit/storage-location.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, test } from 'vitest';
import { normalizeStorageRootFromParent } from '../../src/main/storage/markdown/storageLocation';

describe('storage location', () => {
  test('wraps the selected parent directory with a FragmentOS child directory', () => {
    expect(normalizeStorageRootFromParent('D:/Notes')).toBe('D:/Notes/FragmentOS');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/storage-location.test.ts`
Expected: FAIL with missing module/export.

- [ ] **Step 3: Write minimal implementation**

```ts
import path from 'node:path';

export function normalizeStorageRootFromParent(parentDir: string) {
  return path.join(parentDir, 'FragmentOS');
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/storage-location.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/main/storage/markdown/storageLocation.ts tests/unit/storage-location.test.ts
git commit -m "test: cover storage root migration helpers"
```

### Task 2: Expose Configurable Storage Root Through IPC

**Files:**
- Modify: `C:/AI/x/src/main/storage/markdown/path.ts`
- Modify: `C:/AI/x/src/main/ipc/fragmentIpc.ts`
- Modify: `C:/AI/x/src/main/preload.ts`
- Modify: `C:/AI/x/src/renderer/vite-env.d.ts`
- Modify: `C:/AI/x/src/renderer/services/persistence/markdownClient.ts`
- Test: `C:/AI/x/tests/unit/storage-location.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
test('persists and reloads the configured storage root', async () => {
  // uses a temp userData directory and expects the saved root to be reloaded
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/storage-location.test.ts`
Expected: FAIL because config persistence is missing.

- [ ] **Step 3: Write minimal implementation**

```ts
export async function saveStorageRoot(userDataDir: string, baseDir: string) {
  // write config json
}

export async function loadStorageRoot(userDataDir: string) {
  // read config json or return null
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/storage-location.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/main/storage/markdown/path.ts src/main/ipc/fragmentIpc.ts src/main/preload.ts src/renderer/vite-env.d.ts src/renderer/services/persistence/markdownClient.ts tests/unit/storage-location.test.ts
git commit -m "feat: expose configurable markdown storage root"
```

### Task 3: Add Folder-Modal Trigger and User Feedback

**Files:**
- Modify: `C:/AI/x/src/renderer/features/fragment-os/FragmentOSPage.tsx`
- Modify: `C:/AI/x/tests/unit/fragment-os-persistence-and-machines.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
test('shows a storage-location button in the folder modal and triggers directory selection', async () => {
  // open modal, click button, expect chooseStorageLocation to be called
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/fragment-os-persistence-and-machines.test.tsx`
Expected: FAIL because the button or action does not exist.

- [ ] **Step 3: Write minimal implementation**

```tsx
<button aria-label="设置存放位置" onClick={...}>
  档
</button>
```

- [ ] **Step 4: Run targeted verification**

Run: `npm test -- tests/unit/fragment-os-persistence-and-machines.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/features/fragment-os/FragmentOSPage.tsx tests/unit/fragment-os-persistence-and-machines.test.tsx
git commit -m "feat: add folder modal storage location control"
```

### Task 4: Final Verification

**Files:**
- Modify: `C:/AI/x/src/main/storage/markdown/storageLocation.ts`
- Modify: `C:/AI/x/src/renderer/features/fragment-os/FragmentOSPage.tsx`
- Test: `C:/AI/x/tests/unit/storage-location.test.ts`
- Test: `C:/AI/x/tests/unit/fragment-os-persistence-and-machines.test.tsx`

- [ ] **Step 1: Run full unit test suite**

Run: `npm test`
Expected: PASS with zero failing tests.

- [ ] **Step 2: Run build verification**

Run: `npm run build`
Expected: PASS and produce updated renderer/electron bundles.

- [ ] **Step 3: Review feature behavior against spec**

Checklist:
- folder modal shows the button before `合拢卷宗`
- selected parent directory resolves to `<selected>/FragmentOS`
- current Markdown data is copied before switching
- next launch still reads the custom path
- old location remains untouched as backup

- [ ] **Step 4: Commit**

```bash
git add .
git commit -m "feat: support configurable local markdown storage location"
```
