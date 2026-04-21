import { AnimatePresence, motion } from 'framer-motion';
import type { Receipt } from '../../domain/fragment/types';

type Props = {
  receipt: Receipt;
  selected: boolean;
  swallowing?: boolean;
  swallowTarget?: { x: number; y: number };
  onDelete: () => void;
  onToggleSelect: () => void;
  onDragEnd: (x: number, y: number) => void;
};

export function ReceiptCard({ receipt, selected, swallowing = false, swallowTarget, onDelete, onToggleSelect, onDragEnd }: Props) {
  const animateState = swallowing && swallowTarget
    ? { opacity: 0.1, y: swallowTarget.y, x: swallowTarget.x, scale: 0.4, rotate: 0 }
    : { opacity: receipt.zone === '归档区' ? 0.84 : 1, y: receipt.y, x: receipt.x, scale: selected ? 1.02 : 1, rotate: receipt.rotation };

  return (
    <motion.div
      drag={!swallowing}
      dragMomentum={false}
      onPointerDown={onToggleSelect}
      onDragEnd={(_, info) => onDragEnd(receipt.x + info.offset.x, receipt.y + info.offset.y)}
      initial={{ opacity: 0, y: 120, scale: 0.85, rotate: 0 }}
      animate={animateState}
      whileHover={swallowing ? undefined : { y: receipt.y - 6, rotate: receipt.rotation + 0.8 }}
      whileDrag={swallowing ? undefined : { scale: 1.03, rotate: receipt.rotation + 2, zIndex: 60, opacity: 1 }}
      transition={swallowing ? { duration: 0.38, ease: [0.4, 0.0, 0.2, 1] } : { type: 'spring', stiffness: 230, damping: 20 }}
      className="absolute left-0 top-0 z-20 cursor-grab active:cursor-grabbing"
      style={{ x: receipt.x, y: receipt.y }}
    >
      <div className="relative w-[340px] select-none rounded-t-[4px] bg-white px-7 pt-6 pb-8 shadow-[0_14px_26px_rgba(0,0,0,0.08)]">
        <AnimatePresence>
          {selected && !swallowing && (
            <motion.button initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} onClick={onDelete} className="absolute -right-3 -top-3 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-[#ff6f61] text-sm font-black text-white shadow-[0_8px_18px_rgba(255,111,97,0.35)]">×</motion.button>
          )}
        </AnimatePresence>
        <div className="absolute left-0 top-0 h-full w-[6px] bg-[#ff9157]" />
        {receipt.pinned && <div className="absolute right-5 top-5 rounded-full bg-[#1d232d] px-2 py-1 text-[10px] font-black tracking-[0.14em] text-white">PIN</div>}
        <div className="flex items-center justify-between text-[13px] font-bold text-[#a6a6a6]"><span>MESSAGE</span><span>{receipt.time}</span></div>
        <div className="mt-3 border-t border-dashed border-[#d8d8d8] pt-4 text-[17px] font-semibold leading-8 text-[#272727]">{receipt.text}</div>
      </div>
    </motion.div>
  );
}
