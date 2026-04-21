import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import type { DocumentSheet as DocumentType, FolderRecord } from '../../domain/fragment/types';

type Props = {
  document: DocumentType;
  folders: FolderRecord[];
  onUpdate: (id: string, patch: Partial<DocumentType>) => void;
  onAssignFolder: (documentId: string, folderId: string) => void;
  onDragEnd: (id: string, x: number, y: number) => void;
};

function toMarkdown(doc: DocumentType) {
  return [
    `# ${doc.title}`,
    '',
    '## 高频词汇',
    ...doc.keywords.map((k) => `- ${k}`),
    '',
    '## 结构化提炼',
    doc.structuredSummary,
    '',
    '## 任务拆分',
    ...doc.actionSteps.map((s) => `- [ ] ${s}`),
    '',
    '## AI 提示词',
    '```text',
    doc.promptTemplate,
    '```',
    '',
    '## 个人备注',
    doc.personalNotes || '（空）'
  ].join('\n');
}

function parseMarkdown(md: string, current: DocumentType): Partial<DocumentType> {
  const getSection = (title: string, nextTitles: string[]) => {
    const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nextPattern = nextTitles.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const regex = new RegExp(`## ${escaped}\\n([\\s\\S]*?)(?=\\n## (${nextPattern})|$)`, 'm');
    return (md.match(regex)?.[1] || '').trim();
  };

  const title = (md.match(/^#\s+(.+)$/m)?.[1] || current.title).trim();
  const keywordsRaw = getSection('高频词汇', ['结构化提炼', '任务拆分', 'AI 提示词', '个人备注']);
  const summary = getSection('结构化提炼', ['任务拆分', 'AI 提示词', '个人备注']) || current.structuredSummary;
  const stepsRaw = getSection('任务拆分', ['AI 提示词', '个人备注']);
  const promptRaw = getSection('AI 提示词', ['个人备注']);
  const notes = getSection('个人备注', []) || current.personalNotes;

  const keywords = keywordsRaw.split('\n').map((line) => line.replace(/^-\s*/, '').trim()).filter(Boolean);
  const actionSteps = stepsRaw.split('\n').map((line) => line.replace(/^-\s*\[\s?\]\s*/, '').replace(/^-\s*/, '').trim()).filter(Boolean);
  const promptTemplate = promptRaw.replace(/```text\n?|```/g, '').trim() || current.promptTemplate;

  return {
    title,
    keywords: keywords.length ? keywords : current.keywords,
    structuredSummary: summary,
    actionSteps: actionSteps.length ? actionSteps : current.actionSteps,
    promptTemplate,
    personalNotes: notes
  };
}

export function DocumentSheet({ document, folders, onUpdate, onAssignFolder, onDragEnd }: Props) {
  const [mode, setMode] = useState<'structured' | 'markdown' | 'preview'>('structured');
  const [markdownDraft, setMarkdownDraft] = useState('');
  const markdownValue = useMemo(() => toMarkdown(document), [document]);

  const activateMarkdown = () => {
    setMarkdownDraft(markdownValue);
    setMode('markdown');
  };

  const applyMarkdown = () => {
    const patch = parseMarkdown(markdownDraft, document);
    onUpdate(document.id, patch);
    setMode('structured');
  };

  return (
    <motion.div
      drag
      dragMomentum={false}
      onDragEnd={(_, info) => onDragEnd(document.id, document.x + info.offset.x, document.y + info.offset.y)}
      className="absolute z-30 w-[560px] rounded-sm border border-[#f0e9dc] bg-[#fffef8] px-8 py-7 shadow-[0_24px_44px_rgba(0,0,0,0.12)]"
      style={{ left: document.x, top: document.y }}
      whileDrag={{ scale: 1.01, rotate: 0.4 }}
    >
      <div className="flex items-center justify-between text-[12px] text-[#8f8b81]"><span>{document.title}</span><span>{new Date(document.updatedAt).toLocaleString('zh-CN')}</span></div>
      <div className="mt-3 flex gap-2">
        <button onClick={() => setMode('structured')} className={`rounded px-3 py-1 text-xs ${mode === 'structured' ? 'bg-[#4f3f29] text-[#f9ecd1]' : 'bg-[#eee5d7] text-[#6f6252]'}`}>结构化编辑</button>
        <button onClick={activateMarkdown} className={`rounded px-3 py-1 text-xs ${mode === 'markdown' ? 'bg-[#4f3f29] text-[#f9ecd1]' : 'bg-[#eee5d7] text-[#6f6252]'}`}>Markdown 编辑</button>
        <button onClick={() => setMode('preview')} className={`rounded px-3 py-1 text-xs ${mode === 'preview' ? 'bg-[#4f3f29] text-[#f9ecd1]' : 'bg-[#eee5d7] text-[#6f6252]'}`}>Markdown 预览</button>
      </div>

      {mode === 'structured' && (
        <>
          <section className="mt-4"><h3 className="text-[13px] font-black tracking-[0.14em] text-[#6d6760]">高频词汇</h3><div className="mt-2 flex flex-wrap gap-2">{document.keywords.map((keyword) => <span key={keyword} className="rounded-full bg-[#f3eee2] px-3 py-1 text-[12px] text-[#635c53]">{keyword}</span>)}</div></section>
          <section className="mt-4"><h3 className="text-[13px] font-black tracking-[0.14em] text-[#6d6760]">结构化提炼</h3><textarea value={document.structuredSummary} onChange={(event) => onUpdate(document.id, { structuredSummary: event.target.value })} className="mt-2 h-20 w-full rounded border border-[#e5ded0] bg-[#fff] p-3 text-[13px] leading-6 text-[#3d3832]" /></section>
          <section className="mt-4"><h3 className="text-[13px] font-black tracking-[0.14em] text-[#6d6760]">任务拆分</h3><textarea value={document.actionSteps.join('\n')} onChange={(event) => onUpdate(document.id, { actionSteps: event.target.value.split('\n').filter(Boolean) })} className="mt-2 h-24 w-full rounded border border-[#e5ded0] bg-[#fff] p-3 text-[13px] leading-6 text-[#3d3832]" /></section>
          <section className="mt-4"><h3 className="text-[13px] font-black tracking-[0.14em] text-[#6d6760]">AI 提示词</h3><textarea value={document.promptTemplate} onChange={(event) => onUpdate(document.id, { promptTemplate: event.target.value })} className="mt-2 h-24 w-full rounded border border-[#e5ded0] bg-[#fff] p-3 text-[13px] leading-6 text-[#3d3832]" /></section>
          <section className="mt-4"><h3 className="text-[13px] font-black tracking-[0.14em] text-[#6d6760]">个人备注</h3><textarea value={document.personalNotes} onChange={(event) => onUpdate(document.id, { personalNotes: event.target.value })} className="mt-2 h-20 w-full rounded border border-[#e5ded0] bg-[#fff] p-3 text-[13px] leading-6 text-[#3d3832]" /></section>
        </>
      )}

      {mode === 'markdown' && (
        <div className="mt-4">
          <textarea value={markdownDraft} onChange={(event) => setMarkdownDraft(event.target.value)} className="h-[420px] w-full rounded border border-[#d7cdbd] bg-[#fffcf3] p-3 font-mono text-[12px] leading-6 text-[#3a3329]" />
          <div className="mt-2 flex justify-end gap-2"><button onClick={() => setMode('structured')} className="rounded bg-[#dfd2bf] px-3 py-1 text-xs text-[#5e503e]">取消</button><button onClick={applyMarkdown} className="rounded bg-[#4f3f29] px-3 py-1 text-xs text-[#f9ecd1]">应用 Markdown</button></div>
        </div>
      )}

      {mode === 'preview' && <pre className="mt-4 h-[420px] overflow-auto rounded border border-[#d7cdbd] bg-[#fffcf3] p-3 font-mono text-[12px] leading-6 text-[#3a3329] whitespace-pre-wrap">{markdownValue}</pre>}

      <div className="mt-5 flex items-center justify-between">
        <select value={document.folderId ?? ''} onChange={(event) => onAssignFolder(document.id, event.target.value)} className="w-[220px] rounded border border-[#ddd4c6] bg-white px-3 py-2 text-[12px]">
          <option value="">选择归档文件夹</option>
          {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
        </select>
        <span className="text-[11px] text-[#999286]">关联小票: {document.linkedReceiptIds.join(', ')}</span>
      </div>
    </motion.div>
  );
}
