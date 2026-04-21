import { motion } from 'framer-motion';

type Props = {
  draft: string;
  placeholder: string;
  status: string;
  selectedCount: number;
  onChangeDraft: (value: string) => void;
  onPrint: () => void;
};

export function ThermalPrinter({ draft, placeholder, status, selectedCount, onChangeDraft, onPrint }: Props) {
  return (
    <div className="relative w-[580px] rounded-[44px] px-10 pt-8 pb-7" style={{ background: 'linear-gradient(180deg, #8ddd3c 0%, #7dcb32 50%, #76bf31 100%)', boxShadow: '0 26px 55px rgba(102,153,40,0.28), 0 10px 20px rgba(0,0,0,0.12), inset 0 2px 0 rgba(255,255,255,0.22), inset 0 -6px 12px rgba(91,141,30,0.28)' }}>
      <div className="text-[12px] font-black tracking-[0.12em] text-[#365b18] opacity-90">AUTO-FEED SERIES 9000</div>
      <div className="relative mt-5 overflow-hidden rounded-[22px] border border-[#183010] px-7 py-6" style={{ background: 'linear-gradient(180deg, rgba(5,13,7,0.98) 0%, rgba(8,16,10,0.98) 100%)' }}>
        <div className="mb-2 flex items-center justify-between text-[12px] uppercase tracking-[0.16em] text-[#365f2f]">
          <span>输入缓冲区</span><span>{status}</span>
        </div>
        <textarea value={draft} onChange={(event) => onChangeDraft(event.target.value.slice(0, 220))} placeholder={placeholder} className="h-[118px] w-full resize-none bg-transparent text-[24px] font-black leading-[1.35] tracking-[0.04em] text-[#2f6b29] outline-none" />
      </div>
      <div className="mt-6 flex items-center justify-between">
        <div className="rounded-[16px] bg-white/25 px-4 py-2 text-[12px] font-black tracking-[0.12em] text-[#2f5518]">已选中小票: {selectedCount}</div>
        <motion.button whileTap={{ y: 3, scale: 0.985 }} onClick={onPrint} disabled={!draft.trim()} className="h-[84px] w-[180px] rounded-[20px] bg-[#ff6d1d] text-[#2f1606] text-[20px] font-black tracking-[0.05em] shadow-[0_9px_0_#d85a12,0_18px_24px_rgba(127,66,21,0.24)] disabled:opacity-50">PRINT</motion.button>
      </div>
    </div>
  );
}
