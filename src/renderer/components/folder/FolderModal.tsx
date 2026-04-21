import { motion } from 'framer-motion';
import type { DocumentSheet, FolderRecord, Receipt } from '../../domain/fragment/types';

type Props = {
  folder: FolderRecord;
  documents: DocumentSheet[];
  receipts: Receipt[];
  activeDocumentId: string | null;
  onClose: () => void;
  onPickDocument: (documentId: string) => void;
  onUpdateDocument: (documentId: string, patch: Partial<DocumentSheet>) => void;
};

export function FolderModal({ folder, documents, receipts, activeDocumentId, onClose, onPickDocument, onUpdateDocument }: Props) {
  const activeDocument = documents.find((doc) => doc.id === activeDocumentId) ?? documents[0] ?? null;

  return (
    <motion.div
      className="absolute inset-0 z-50 bg-black/40 p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="h-full rounded-[20px] border border-[#bfa777] bg-[linear-gradient(180deg,#f3e3c6,#e0cb9f)] p-5 shadow-[0_20px_45px_rgba(0,0,0,0.2)]"
        initial={{ opacity: 0, scale: 0.92, y: 24, rotateX: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16, rotateX: -6 }}
        transition={{ type: 'spring', stiffness: 220, damping: 22 }}
        style={{ transformOrigin: '50% 100%' }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[18px] font-black text-[#58442a]">{folder.name}</h2>
          <button onClick={onClose} className="rounded bg-[#5b4629] px-3 py-2 text-xs font-black tracking-[0.12em] text-[#f9e9c6]">合拢</button>
        </div>

        <div className="grid h-[calc(100%-52px)] grid-cols-[320px_1fr] gap-4">
          <aside className="overflow-auto rounded-[14px] bg-[#f8efd9] p-3">
            <div className="text-[11px] font-black tracking-[0.12em] text-[#7a6140]">左侧｜原料区</div>
            {folder.receiptGroups.map((group) => {
              const doc = documents.find((item) => item.id === group.documentId);
              return (
                <button key={group.documentId} onClick={() => onPickDocument(group.documentId)} className="mt-3 w-full rounded border border-[#d6c09a] bg-[#fff8e8] p-3 text-left">
                  <div className="text-[12px] font-black text-[#59472e]">{doc?.title ?? group.documentId}</div>
                  <div className="mt-1 text-[11px] text-[#7f6f58]">回形针组：{group.receiptIds.length} 张</div>
                  <div className="mt-1 text-[12px] text-[#3c3125]">{group.receiptIds.map((id) => receipts.find((item) => item.id === id)?.text || id).join(' / ')}</div>
                </button>
              );
            })}
          </aside>

          <section className="rounded-[14px] bg-[#fffef8] p-4">
            <div className="text-[11px] font-black tracking-[0.12em] text-[#7a6140]">右侧｜成品区</div>
            {activeDocument ? (
              <>
                <h3 className="mt-3 text-[16px] font-black text-[#493825]">{activeDocument.title}</h3>
                <textarea value={activeDocument.structuredSummary} onChange={(event) => onUpdateDocument(activeDocument.id, { structuredSummary: event.target.value })} className="mt-3 h-24 w-full rounded border border-[#e5ded0] p-3 text-[13px]" />
                <textarea value={activeDocument.actionSteps.join('\n')} onChange={(event) => onUpdateDocument(activeDocument.id, { actionSteps: event.target.value.split('\n').filter(Boolean) })} className="mt-3 h-24 w-full rounded border border-[#e5ded0] p-3 text-[13px]" />
                <textarea value={activeDocument.promptTemplate} onChange={(event) => onUpdateDocument(activeDocument.id, { promptTemplate: event.target.value })} className="mt-3 h-28 w-full rounded border border-[#e5ded0] p-3 text-[13px]" />
              </>
            ) : (
              <div className="mt-6 text-[13px] text-[#8b7f6e]">当前文件夹暂无内容。</div>
            )}
          </section>
        </div>
      </motion.div>
    </motion.div>
  );
}
