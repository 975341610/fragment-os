# Fragment OS Electron 化与多文件架构设计（复古拟态版）

**日期**：2026-04-17  
**目标**：在保持现有 demo 复古+拟态风格的前提下，完成模块 1-3，可本地持久化 `.md`，并为后续 Ollama/API 接入预留统一扩展接口。

## 1. 范围与边界

### 本次实现范围（模块 1-3）
1. 模块 1 捕获端：热敏打印机输入与小票生成
2. 模块 2 处理端：AI 打字机吞票、流式输出、大纸张生成
3. 模块 3 收纳端：牛皮纸文件夹收纳与展开检阅
4. 本地持久化：独立 Document `.md` + Folder 汇总 `.md` + `index.md`

### 暂不实现
1. 真实在线 API 调用（仅保留接口）
2. 云端同步
3. 多用户协作

## 2. 技术选型

1. 桌面容器：Electron
2. 前端：React + TypeScript + Framer Motion + TailwindCSS
3. 状态管理：轻量 store（Zustand）
4. 持久化：Electron 主进程文件系统写入 Markdown

## 3. 架构分层

1. UI 层：复古拟态组件（Printer / Typewriter / Receipt / Document / Folder）
2. 应用编排层：页面流转、拖拽碰撞、模块协同
3. 领域层：`Receipt` / `Document` / `Folder` 业务模型与规则
4. 基础设施层：AI Provider 抽象、Markdown 文件写入、IPC

## 4. 关键交互设计

### 模块 1：热敏打印机
1. 输入文本后按 PRINT 或快捷键生成 Receipt
2. 小票自由拖拽、堆叠
3. 分区中文化命名：
   - `收件区`（原 Inbox）
   - `聚类区`（原 Cluster）
   - `归档区`（原 Archive）

### 模块 2：AI 打字机
1. 支持单张/多张 Receipt 拖入进纸区
2. 吸入后触发流式输出动画
3. 生成可编辑 `DocumentSheet`
4. 内容结构固定：
   - 高频词汇
   - 结构化提炼
   - 任务拆分
   - AI 提示词
   - 个人备注

### 模块 3：文件夹系统
1. 文件夹支持胶带双击改名
2. Document 拖拽吸附到文件夹
3. 展开态：左侧小票组，右侧 Document 编辑区
4. 收起后恢复桌面态

## 5. AI Provider 设计（先模拟）

统一接口：
- `analyzeReceipts(receipts)`
- `streamAnalyze(receipts, onChunk)`

首版实现：`MockAIProvider`
- 规则提词
- 模板化生成结构化内容
- 模拟 chunk 流输出

扩展预留：
- `OllamaProvider`
- `ApiProvider`（用户输入 API Key）

## 6. Markdown 持久化策略（双写）

### 文件组织
1. `data/documents/YYYY-MM-DD/<documentId>.md`
2. `data/folders/<folderName>.md`
3. `data/index.md`

### 写入策略
1. 每次生成 Document 时写独立 `.md`
2. 当 Document 被收纳进 Folder 时，更新对应 Folder 汇总 `.md`
3. 每次写入后刷新 `index.md`（计数、最近更新、跳转）

## 7. 拆分后的文件结构（首版）

- `src/renderer/features/fragment-os/FragmentOSPage.tsx`
- `src/renderer/features/fragment-os/state/useFragmentStore.ts`
- `src/renderer/features/fragment-os/logic/collision.ts`
- `src/renderer/features/fragment-os/logic/selection.ts`
- `src/renderer/components/printer/ThermalPrinter.tsx`
- `src/renderer/components/typewriter/AITypewriter.tsx`
- `src/renderer/components/receipt/ReceiptCard.tsx`
- `src/renderer/components/document/DocumentSheet.tsx`
- `src/renderer/components/folder/FolderCard.tsx`
- `src/renderer/components/folder/FolderModal.tsx`
- `src/renderer/services/ai/providers/MockAIProvider.ts`
- `src/main/ipc/fragmentIpc.ts`
- `src/main/storage/markdown/writeDocumentMd.ts`
- `src/main/storage/markdown/writeFolderSummaryMd.ts`
- `src/main/storage/markdown/writeIndexMd.ts`

## 8. 验收标准

1. 可以从输入到生成 Receipt、拖拽、投喂打字机、生成 Document
2. Document 能被拖入 Folder 并在展开态检阅编辑
3. 数据写入本地 markdown：独立文档 + 文件夹汇总 + 索引
4. 视觉风格保持复古拟态，不退化为通用后台风
5. 为后续 Ollama/API 接入保留无破坏扩展点

## 9. 风险与缓解

1. Electron 文件权限差异：统一通过主进程写文件
2. 拖拽碰撞复杂度：先采用 AABB 检测 + 吸附阈值
3. 流式 UI 卡顿：分片更新 + 动画与数据解耦

## 10. 实施顺序

1. 初始化 Electron + React + TS 工程骨架
2. 拆分现有 demo 为组件化结构并保持视觉一致
3. 接入 MockAIProvider 与打字机流式输出
4. 加入 Folder 展开与收纳联动
5. 接入 Markdown 持久化（双写 + 索引）
6. 联调与基础验证
