# Fragment OS

一个用于收集“碎片化、突然出现的灵感”的桌面化创作工作台。  
它保留了复古 + 拟态的视觉风格，并将灵感从小票流转到结构化文档，支持本地 Markdown 持久化。

## 项目简介

Fragment OS 的核心目标是把跳跃、混乱的想法，快速转成可继续推进的内容：

- 快速记录：通过“打印机”输入灵感，生成可拖拽的小票
- 结构化整理：将小票拖入“打字机”后，输出结构化文档
- Prompt 转换：文档可用于 AI Prompt 生成与后续执行拆解
- 本地优先：数据以 `.md` 形式落地在本地目录，便于检索与迁移

## 主要能力

- 无限画布：支持自由缩放与平移
- 物件交互：小票、文件夹、打字机、打印机可自由拖拽
- 机器流程：打印出纸、吞票生成文档、动画反馈
- 持久化：工作区状态与内容本地保存，重启后可恢复
- AI 接入策略：
- 先用本地模拟 AI（开发联调稳定）
- 支持接入 Ollama（本地模型）
- 支持用户输入 API 进行外部模型调用

## 本地启动

```bash
npm install
npm run dev
```

如果你使用一键脚本：

- PowerShell：`./start-fragment-os.ps1`
- CMD：`start-fragment-os.bat`

## 项目结构

```text
x/
├─ demo/                       # 交互与视觉参考 demo
├─ docs/                       # 文档与设计说明
├─ src/
│  ├─ main/                    # Electron 主进程
│  ├─ preload/                 # Electron preload 桥接
│  └─ renderer/                # 前端渲染层（React）
│     ├─ features/fragment-os/ # 核心业务：画布、机器、文档、状态
│     ├─ services/ai/          # AI provider：mock / Ollama / API
│     └─ ...
├─ tests/                      # 单元与回归测试
├─ Fragment_OS_PRD.md          # 需求文档
├─ START.md                    # 快速开始说明
├─ package.json
└─ vite.config.ts
```

## 数据与存储

- 内容以 Markdown 为主进行本地落盘（文档、索引、文件夹摘要、工作区快照）
- 支持用户自定义本地存储目录

## 开发说明

- 技术栈：Electron + React + TypeScript + Vite + Vitest
- 当前重点：AI 输出稳定化、真流式输出、可用模型自动选择与结构化返回增强

