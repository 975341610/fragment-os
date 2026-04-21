import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

type Zone = "inbox" | "cluster" | "archive";

type Receipt = {
  id: string;
  text: string;
  time: string;
  pinned?: boolean;
  x: number;
  y: number;
  rotation: number;
  zone?: Zone;
  accent?: "warm" | "mint" | "sky";
};

const seedReceipts: Receipt[] = [
  {
    id: "7052",
    time: "08:06",
    text: "我们常常对一些生活小事斤斤计较，却对那些大事毫不在心。",
    x: 40,
    y: 80,
    rotation: -1.5,
    zone: "inbox",
    accent: "warm",
  },
  {
    id: "8658",
    time: "08:06",
    text: "你好！",
    x: 1030,
    y: 82,
    rotation: 1,
    zone: "inbox",
    accent: "sky",
  },
  {
    id: "6995",
    time: "08:07",
    text: "hello world",
    x: 500,
    y: 190,
    rotation: 0.6,
    zone: "cluster",
    accent: "mint",
  },
];

const prompts = [
  "记下一闪而过的念头…",
  "把此刻的小想法打印出来",
  "输入一句碎片，按下 PRINT",
  "把脑海中的噪音变成可整理的纸条",
];

const zoneAnchors: Record<Zone, { x: number; y: number; rotation: number }> = {
  inbox: { x: 115, y: 84, rotation: -2.2 },
  cluster: { x: 1068, y: 130, rotation: 1.8 },
  archive: { x: 1025, y: 485, rotation: 0.2 },
};

export default function TicketPrinterFragmentUI() {
  const [receipts, setReceipts] = useState<Receipt[]>(seedReceipts);
  const [draft, setDraft] = useState("");
  const [isPrinting, setIsPrinting] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [printerFlash, setPrinterFlash] = useState(false);
  const [feedPulse, setFeedPulse] = useState(0);
  const [lastAction, setLastAction] = useState("THERMAL SYSTEM READY");
  const sequenceRef = useRef(9058);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % prompts.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  const stats = useMemo(() => {
    const inbox = receipts.filter((item) => item.zone !== "archive").length;
    const archive = receipts.filter((item) => item.zone === "archive").length;
    return {
      total: receipts.length,
      pinned: receipts.filter((item) => item.pinned).length,
      latest: receipts[receipts.length - 1]?.id ?? "----",
      inbox,
      archive,
    };
  }, [receipts]);

  const activeReceipt = receipts.find((item) => item.id === activeId) ?? null;

  const createReceiptAccent = (text: string): Receipt["accent"] => {
    const length = text.length;
    if (length <= 8) return "sky";
    if (/[？！!?]/.test(text)) return "warm";
    return length % 2 === 0 ? "mint" : "warm";
  };

  const handlePrint = () => {
    const text = draft.trim();
    if (!text || isPrinting) return;

    setIsPrinting(true);
    setPrinterFlash(true);
    setFeedPulse((prev) => prev + 1);
    setLastAction("THERMAL FEED ACTIVE");
    sequenceRef.current += 1;

    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const index = receipts.length;
    const lane = index % 4;
    const side = index % 2 === 0 ? -1 : 1;

    const newReceipt: Receipt = {
      id: String(sequenceRef.current),
      text,
      time,
      pinned: false,
      zone: "inbox",
      accent: createReceiptAccent(text),
      x: 210 + side * (62 + (index % 3) * 10),
      y: 76 + lane * 92,
      rotation: side * (1.2 + (index % 4) * 0.5),
    };

    window.setTimeout(() => {
      setReceipts((prev) => [...prev, newReceipt]);
      setDraft("");
      setActiveId(newReceipt.id);
      setLastAction(`FRAGMENT #${newReceipt.id} PRINTED`);
    }, 460);

    window.setTimeout(() => setPrinterFlash(false), 220);
    window.setTimeout(() => {
      setIsPrinting(false);
      setLastAction("READY TO SORT");
    }, 1200);
  };

  const handleDelete = () => {
    if (!receipts.length) return;
    const deleted = receipts[receipts.length - 1];
    setReceipts((prev) => prev.slice(0, -1));
    setActiveId(null);
    setLastAction(`DISCARDED #${deleted.id}`);
  };

  const handlePin = () => {
    if (!activeId) return;
    setReceipts((prev) =>
      prev.map((item) =>
        item.id === activeId ? { ...item, pinned: !item.pinned } : item,
      ),
    );
    setLastAction(activeReceipt?.pinned ? "PIN REMOVED" : "PIN APPLIED");
  };

  const updateReceipt = (id: string, patch: Partial<Receipt>) => {
    setReceipts((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const updateReceiptPosition = (id: string, x: number, y: number) => {
    setReceipts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, x, y } : item)),
    );
  };

  const removeReceipt = (id: string) => {
    setReceipts((prev) => prev.filter((item) => item.id !== id));
    if (activeId === id) setActiveId(null);
    setLastAction(`REMOVED #${id}`);
  };

  const moveReceiptToZone = (id: string, zone: Zone) => {
    const target = zoneAnchors[zone];
    const siblingCount = receipts.filter((item) => item.zone === zone && item.id !== id).length;
    const col = siblingCount % 2;
    const row = Math.floor(siblingCount / 2);
    const offsetX = col * 178 + (zone === "archive" ? 0 : 12);
    const offsetY = row * 108;
    const nextX = target.x + offsetX;
    const nextY = target.y + offsetY;
    const nextRotation = target.rotation + (siblingCount % 3 === 0 ? -1.1 : siblingCount % 3 === 1 ? 0.8 : -0.35);

    updateReceipt(id, { zone, x: nextX, y: nextY, rotation: nextRotation });
    setActiveId(id);
    setLastAction(`MOVED TO ${zone.toUpperCase()}`);
  };

  return (
    <div className="min-h-screen bg-[#edf0f2] relative overflow-hidden font-sans text-[#1d1d1d]">
      <DotGridBackground />
      <AmbientGlow />
      <FloatingDust />

      <main className="relative z-10 min-h-screen flex items-center justify-center px-6 py-16">
        <div className="relative w-full max-w-[1400px] h-[860px]">
          <SortingZone
            title="INBOX"
            subtitle="新打印的碎片先落在这里"
            x="left-6"
            y="top-14"
            tone="warm"
          />
          <SortingZone
            title="CLUSTER"
            subtitle="把彼此相关的念头临时归拢"
            x="right-10"
            y="top-20"
            tone="sky"
          />
          <SortingZone
            title="ARCHIVE"
            subtitle="已经整理好的，先轻轻收进去"
            x="right-8"
            y="bottom-12"
            tone="mint"
          />

          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[5%]">
            <PrinterMachine
              draft={draft}
              setDraft={setDraft}
              isPrinting={isPrinting}
              onPrint={handlePrint}
              onDelete={handleDelete}
              onPin={handlePin}
              stats={stats}
              placeholder={prompts[placeholderIndex]}
              printerFlash={printerFlash}
              feedPulse={feedPulse}
              statusText={lastAction}
            />
          </div>

          <AnimatePresence>
            {isPrinting && (
              <motion.div
                initial={{ opacity: 0, y: 86, scale: 0.88 }}
                animate={{ opacity: 1, y: -18, scale: 1 }}
                exit={{ opacity: 0, y: -92, scale: 0.96 }}
                transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-1/2 top-[264px] z-40 -translate-x-1/2"
              >
                <ReceiptCardShell text={draft || "…"} time="NOW" id="printing" printing accent="mint" />
              </motion.div>
            )}
          </AnimatePresence>

          {receipts.map((receipt) => (
            <DraggableReceipt
              key={receipt.id}
              receipt={receipt}
              isActive={activeId === receipt.id}
              onSelect={() => setActiveId(receipt.id)}
              onDelete={() => removeReceipt(receipt.id)}
              onDragEnd={(x, y) => updateReceiptPosition(receipt.id, x, y)}
            />
          ))}

          <div className="absolute left-7 bottom-6 w-[330px] rounded-[28px] border border-white/60 bg-white/60 px-5 py-4 backdrop-blur-md shadow-[0_12px_28px_rgba(0,0,0,0.06)]">
            <div className="text-[11px] font-black tracking-[0.18em] text-[#8f959b]">FRAGMENT MODE</div>
            <div className="mt-2 text-[14px] leading-6 text-[#50565d]">
              输入一句闪念，按下打印，把模糊的思绪变成可拖拽、可收藏、可整理的小票碎片。
            </div>
            <div className="mt-4 flex gap-2 text-[11px] font-black tracking-[0.12em] text-[#7a8188]">
              <span className="rounded-full bg-white px-3 py-2 shadow-[0_6px_14px_rgba(0,0,0,0.04)]">PRINT →</span>
              <span className="rounded-full bg-white px-3 py-2 shadow-[0_6px_14px_rgba(0,0,0,0.04)]">SORT →</span>
              <span className="rounded-full bg-white px-3 py-2 shadow-[0_6px_14px_rgba(0,0,0,0.04)]">ARCHIVE</span>
            </div>
          </div>

          <InspectorPanel
            activeReceipt={activeReceipt}
            onMove={(zone) => activeId && moveReceiptToZone(activeId, zone)}
            onPin={handlePin}
            onDelete={() => activeId && removeReceipt(activeId)}
          />
        </div>
      </main>
    </div>
  );
}

function DotGridBackground() {
  return (
    <div
      className="absolute inset-0 opacity-70"
      style={{
        backgroundImage: "radial-gradient(circle, rgba(120,130,140,0.18) 1px, transparent 1.2px)",
        backgroundSize: "22px 22px",
        backgroundPosition: "0 0",
      }}
    />
  );
}

function AmbientGlow() {
  return (
    <>
      <div className="absolute left-1/2 top-[48%] h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(139,221,60,0.15),transparent_68%)] blur-2xl" />
      <div className="absolute left-[20%] top-[18%] h-[280px] w-[280px] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.55),transparent_72%)] blur-3xl" />
      <div className="absolute right-[18%] top-[16%] h-[240px] w-[240px] rounded-full bg-[radial-gradient(circle,rgba(142,212,255,0.2),transparent_68%)] blur-3xl" />
    </>
  );
}

function FloatingDust() {
  return (
    <>
      {[...Array(10)].map((_, index) => (
        <motion.span
          key={index}
          className="absolute block rounded-full bg-white/60"
          style={{
            width: 4 + (index % 3),
            height: 4 + (index % 3),
            left: `${8 + index * 9}%`,
            top: `${14 + (index % 5) * 14}%`,
          }}
          animate={{
            y: [0, -18 - (index % 4) * 5, 0],
            opacity: [0.12, 0.5, 0.12],
          }}
          transition={{
            duration: 4 + index * 0.45,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      ))}
    </>
  );
}

function SortingZone({
  title,
  subtitle,
  x,
  y,
  tone,
}: {
  title: string;
  subtitle: string;
  x: string;
  y: string;
  tone: "warm" | "mint" | "sky";
}) {
  const toneMap = {
    warm: "from-[#fff3e8] to-[#ffffff] text-[#b86a37] border-[#ffd7ba]",
    mint: "from-[#eef9ec] to-[#ffffff] text-[#5a8a43] border-[#d8efcf]",
    sky: "from-[#edf7ff] to-[#ffffff] text-[#5485ab] border-[#d3e7f8]",
  };

  return (
    <div className={`absolute ${x} ${y} w-[260px] rounded-[26px] border bg-gradient-to-b ${toneMap[tone]} px-5 py-4 shadow-[0_12px_28px_rgba(0,0,0,0.05)]`}>
      <div className="text-[11px] font-black tracking-[0.18em]">{title}</div>
      <div className="mt-2 text-[13px] leading-6 text-[#747d85]">{subtitle}</div>
    </div>
  );
}

function PrinterMachine({
  draft,
  setDraft,
  isPrinting,
  onPrint,
  onDelete,
  onPin,
  stats,
  placeholder,
  printerFlash,
  feedPulse,
  statusText,
}: {
  draft: string;
  setDraft: (value: string) => void;
  isPrinting: boolean;
  onPrint: () => void;
  onDelete: () => void;
  onPin: () => void;
  stats: { total: number; pinned: number; latest: string; inbox: number; archive: number };
  placeholder: string;
  printerFlash: boolean;
  feedPulse: number;
  statusText: string;
}) {
  return (
    <div className="relative">
      <motion.div
        animate={{ y: isPrinting ? -12 : 0, scaleX: isPrinting ? 0.98 : 1 }}
        transition={{ duration: 0.22 }}
        className="absolute left-1/2 -top-7 h-7 w-48 -translate-x-1/2 rounded-t-xl rounded-b-sm bg-[#11161d] shadow-[0_18px_22px_rgba(0,0,0,0.18)]"
      />

      <motion.div
        animate={{ y: isPrinting ? 7 : 0, scale: isPrinting ? 0.996 : 1 }}
        transition={{ duration: 0.22 }}
        className="relative w-[560px] rounded-[44px] px-10 pt-8 pb-7"
        style={{
          background: "linear-gradient(180deg, #8ddd3c 0%, #7dcb32 50%, #76bf31 100%)",
          boxShadow:
            "0 26px 55px rgba(102, 153, 40, 0.28), 0 10px 20px rgba(0,0,0,0.12), inset 0 2px 0 rgba(255,255,255,0.22), inset 0 -6px 12px rgba(91,141,30,0.28)",
        }}
      >
        <AnimatePresence>
          {printerFlash && (
            <motion.div
              initial={{ opacity: 0.55 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 rounded-[44px] bg-white"
            />
          )}
        </AnimatePresence>

        <div className="flex items-start justify-between text-[12px] font-black tracking-[0.12em] text-[#365b18] opacity-90">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff684f] shadow-[0_0_10px_rgba(255,104,79,0.4)]" />
              <span>AUTO-FEED</span>
            </div>
            <div className="mt-1 text-[11px] opacity-70">SERIES 9000</div>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <span>5G</span>
            <span className="flex items-end gap-[3px]">
              <i className="block w-[3px] h-[8px] rounded-full bg-[#365b18]" />
              <i className="block w-[3px] h-[12px] rounded-full bg-[#365b18]" />
              <i className="block w-[3px] h-[16px] rounded-full bg-[#365b18]" />
            </span>
          </div>
        </div>

        <Screen
          draft={draft}
          setDraft={setDraft}
          placeholder={placeholder}
          isPrinting={isPrinting}
          feedPulse={feedPulse}
          statusText={statusText}
        />

        <div className="mt-4 grid grid-cols-5 gap-3 rounded-[20px] border border-white/25 bg-[rgba(255,255,255,0.1)] px-4 py-3 text-[#315117] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          <StatusCell label="TOTAL" value={String(stats.total).padStart(2, "0")} />
          <StatusCell label="PINNED" value={String(stats.pinned).padStart(2, "0")} />
          <StatusCell label="INBOX" value={String(stats.inbox).padStart(2, "0")} />
          <StatusCell label="ARCHIVE" value={String(stats.archive).padStart(2, "0")} />
          <StatusCell label="LATEST" value={stats.latest} />
        </div>

        <div className="mt-7 flex items-end justify-between gap-6">
          <div className="flex items-center gap-4">
            <RoundButton icon="☆" onClick={onPin} title="收藏当前小票" />
            <RoundButton icon="🗑" onClick={onDelete} title="删除最后一张" />
            <div className="mx-2 flex flex-col gap-2 pb-2 opacity-45">
              <span className="h-[4px] w-12 rounded-full bg-[#355619]" />
              <span className="h-[4px] w-12 rounded-full bg-[#355619]" />
              <span className="h-[4px] w-12 rounded-full bg-[#355619]" />
            </div>
          </div>

          <motion.button
            whileTap={{ y: 3, scale: 0.985 }}
            onClick={onPrint}
            disabled={!draft.trim() || isPrinting}
            className="h-[84px] w-[180px] rounded-[20px] bg-[#ff6d1d] text-[#2f1606] text-[20px] font-black tracking-[0.05em] shadow-[0_9px_0_#d85a12,0_18px_24px_rgba(127,66,21,0.24),inset_0_1px_0_rgba(255,255,255,0.25)] transition disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-[0_9px_0_#d85a12,0_8px_14px_rgba(127,66,21,0.12),inset_0_1px_0_rgba(255,255,255,0.25)]"
          >
            <motion.span
              animate={isPrinting ? { opacity: [1, 0.6, 1] } : { opacity: 1 }}
              transition={isPrinting ? { duration: 0.52, repeat: Infinity } : { duration: 0.2 }}
              className="inline-flex items-center gap-2"
            >
              {isPrinting ? "PRINTING" : "PRINT"}
              <span className="text-lg">🖨</span>
            </motion.span>
          </motion.button>
        </div>
      </motion.div>

      <div className="absolute left-1/2 -bottom-5 -translate-x-1/2 rounded-md bg-[#2a2f36] px-5 py-1.5 text-[10px] font-black tracking-[0.2em] text-white shadow-[0_8px_15px_rgba(0,0,0,0.15)]">
        MOTOROLA
      </div>
    </div>
  );
}

function Screen({
  draft,
  setDraft,
  placeholder,
  isPrinting,
  feedPulse,
  statusText,
}: {
  draft: string;
  setDraft: (value: string) => void;
  placeholder: string;
  isPrinting: boolean;
  feedPulse: number;
  statusText: string;
}) {
  return (
    <div
      className="relative mt-5 overflow-hidden rounded-[22px] border border-[#183010] px-7 py-6"
      style={{
        background: "linear-gradient(180deg, rgba(5,13,7,0.98) 0%, rgba(8,16,10,0.98) 100%)",
        boxShadow:
          "inset 0 2px 0 rgba(255,255,255,0.03), inset 0 0 40px rgba(14,80,31,0.12), 0 2px 0 rgba(44,93,17,0.18)",
      }}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "repeating-linear-gradient(180deg, rgba(94,156,74,0.04) 0px, rgba(94,156,74,0.04) 2px, transparent 2px, transparent 5px)",
          mixBlendMode: "screen",
        }}
      />
      <motion.div
        key={feedPulse}
        initial={{ opacity: 0.26, y: -26 }}
        animate={{ opacity: [0.12, 0.36, 0.1], y: 148 }}
        transition={{ duration: 0.7, ease: "easeInOut" }}
        className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-[linear-gradient(180deg,rgba(144,255,155,0.2),rgba(144,255,155,0))] blur-md"
      />
      <div className="relative z-10 text-[#244d1f] font-mono">
        <div className="flex items-center justify-between text-[13px] tracking-[0.08em] opacity-70">
          <span className="inline-flex items-center gap-2">
            <span>📁</span>
            <span>COMPOSE_MODE</span>
          </span>
          <span className="h-3 w-5 rounded-sm border border-[#335e2f]" />
        </div>

        <div className="mt-6 rounded-[16px] border border-[#22451e] bg-[rgba(8,14,9,0.48)] px-5 py-4 shadow-[inset_0_0_18px_rgba(44,105,33,0.08)]">
          <div className="mb-3 flex items-center justify-between text-[13px] uppercase tracking-[0.16em] text-[#365f2f]">
            <span>input buffer</span>
            <motion.span
              animate={isPrinting ? { opacity: [0.35, 1, 0.35] } : { opacity: 0.65 }}
              transition={isPrinting ? { duration: 0.35, repeat: Infinity } : { duration: 0.2 }}
              className="text-[11px]"
            >
              {statusText}
            </motion.span>
          </div>
          <div className="relative min-h-[108px]">
            {!draft && (
              <div className="pointer-events-none absolute inset-0 text-[16px] leading-7 text-[#2d5b28] opacity-50">
                &gt; {placeholder}
              </div>
            )}
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, 120))}
              placeholder=""
              className="relative z-10 h-[108px] w-full resize-none bg-transparent pr-3 text-[28px] font-black leading-[1.35] tracking-[0.04em] text-[#2f6b29] caret-[#3b8d36] outline-none [text-shadow:0_0_12px_rgba(65,162,67,0.16)]"
            />
            <motion.span
              animate={{ opacity: [0.22, 1, 0.22] }}
              transition={{ duration: 1.1, repeat: Infinity }}
              className="pointer-events-none absolute bottom-3 right-1 inline-block h-7 w-3 bg-[#2e6427]"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-[12px] tracking-[0.12em] text-[#315a2c] opacity-70">
          <span>{isPrinting ? "THERMAL FEED ACTIVE" : "READY TO PRINT"}</span>
          <span>{draft.length.toString().padStart(3, "0")}/120</span>
        </div>
      </div>
    </div>
  );
}

function StatusCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] bg-[rgba(255,255,255,0.13)] px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
      <div className="text-[10px] font-black tracking-[0.16em] opacity-60">{label}</div>
      <div className="mt-1 text-[18px] font-black tracking-[0.06em] truncate">{value}</div>
    </div>
  );
}

function RoundButton({
  icon,
  onClick,
  title,
}: {
  icon: string;
  onClick?: () => void;
  title?: string;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="h-[78px] w-[78px] rounded-full bg-[#252b37] text-[30px] text-[#818796] shadow-[0_8px_0_#1d222c,0_14px_20px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.08)] transition active:translate-y-[3px] active:shadow-[0_5px_0_#1d222c,0_10px_16px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.08)]"
    >
      {icon}
    </button>
  );
}

function InspectorPanel({
  activeReceipt,
  onMove,
  onPin,
  onDelete,
}: {
  activeReceipt: Receipt | null;
  onMove: (zone: Zone) => void;
  onPin: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="absolute right-6 top-1/2 w-[260px] -translate-y-1/2 rounded-[28px] border border-white/60 bg-white/70 px-5 py-5 backdrop-blur-md shadow-[0_16px_32px_rgba(0,0,0,0.07)]">
      <div className="text-[11px] font-black tracking-[0.18em] text-[#8f959b]">FRAGMENT INSPECTOR</div>
      {activeReceipt ? (
        <>
          <div className="mt-3 rounded-[18px] bg-[#f8fafb] px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
            <div className="flex items-center justify-between text-[12px] font-black tracking-[0.12em] text-[#97a0a9]">
              <span>#{activeReceipt.id}</span>
              <span>{activeReceipt.time}</span>
            </div>
            <div className="mt-3 text-[14px] leading-6 text-[#3e454d]">{activeReceipt.text}</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <MiniAction label="TO INBOX" onClick={() => onMove("inbox")} />
            <MiniAction label="TO CLUSTER" onClick={() => onMove("cluster")} />
            <MiniAction label="ARCHIVE" onClick={() => onMove("archive")} />
            <MiniAction label={activeReceipt.pinned ? "UNPIN" : "PIN"} onClick={onPin} />
          </div>
          <button
            onClick={onDelete}
            className="mt-3 w-full rounded-[16px] bg-[#1f2530] px-4 py-3 text-[12px] font-black tracking-[0.14em] text-white shadow-[0_10px_18px_rgba(0,0,0,0.12)]"
          >
            DELETE FRAGMENT
          </button>
        </>
      ) : (
        <div className="mt-4 rounded-[20px] bg-[#f8fafb] px-4 py-6 text-[14px] leading-6 text-[#6d757c]">
          选中一张小票后，这里会出现快捷整理动作。你可以一键把它送去 Inbox、Cluster 或 Archive。
        </div>
      )}
    </div>
  );
}

function MiniAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-[14px] border border-[#e6ecef] bg-white px-3 py-3 text-[11px] font-black tracking-[0.13em] text-[#56606a] shadow-[0_8px_16px_rgba(0,0,0,0.04)] transition hover:-translate-y-[1px]"
    >
      {label}
    </button>
  );
}

function DraggableReceipt({
  receipt,
  isActive,
  onSelect,
  onDelete,
  onDragEnd,
}: {
  receipt: Receipt;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDragEnd: (x: number, y: number) => void;
}) {
  return (
    <motion.div
      drag
      dragMomentum={false}
      onPointerDown={onSelect}
      onDragEnd={(_, info) => onDragEnd(receipt.x + info.offset.x, receipt.y + info.offset.y)}
      initial={{ opacity: 0, y: 120, scale: 0.85, rotate: 0 }}
      animate={{
        opacity: receipt.zone === "archive" ? 0.84 : 1,
        y: receipt.y,
        x: receipt.x,
        scale: isActive ? 1.02 : receipt.zone === "archive" ? 0.96 : 1,
        rotate: receipt.rotation,
      }}
      whileHover={{ y: receipt.y - 6, rotate: receipt.rotation + 0.8 }}
      whileDrag={{ scale: 1.03, rotate: receipt.rotation + 2, zIndex: 60, opacity: 1 }}
      transition={{ type: "spring", stiffness: 230, damping: 20 }}
      className="absolute left-0 top-0 z-20 cursor-grab active:cursor-grabbing"
      style={{ x: receipt.x, y: receipt.y }}
    >
      <div className="relative">
        <AnimatePresence>
          {isActive && (
            <motion.button
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              onClick={onDelete}
              className="absolute -right-3 -top-3 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-[#ff6f61] text-sm font-black text-white shadow-[0_8px_18px_rgba(255,111,97,0.35)]"
            >
              ×
            </motion.button>
          )}
        </AnimatePresence>
        <ReceiptCardShell
          text={receipt.text}
          time={receipt.time}
          id={receipt.id}
          active={isActive}
          pinned={receipt.pinned}
          accent={receipt.accent}
          archived={receipt.zone === "archive"}
        />
      </div>
    </motion.div>
  );
}

function ReceiptCardShell({
  text,
  time,
  id,
  active = false,
  printing = false,
  pinned = false,
  accent = "warm",
  archived = false,
}: {
  text: string;
  time: string;
  id: string;
  active?: boolean;
  printing?: boolean;
  pinned?: boolean;
  accent?: "warm" | "mint" | "sky";
  archived?: boolean;
}) {
  const accentClass = {
    warm: "bg-[#ff9157]",
    mint: "bg-[#6fc960]",
    sky: "bg-[#63b6ff]",
  }[accent];

  return (
    <div className="w-[340px] select-none">
      <div
        className={`relative rounded-t-[4px] bg-white px-7 pt-6 pb-8 ${
          active ? "shadow-[0_24px_52px_rgba(0,0,0,0.18)]" : "shadow-[0_14px_26px_rgba(0,0,0,0.08)]"
        } ${archived ? "opacity-90 saturate-[0.86]" : ""}`}
      >
        <div className={`absolute left-0 top-0 h-full w-[6px] ${accentClass}`} />

        {pinned && (
          <div className="absolute right-5 top-5 rounded-full bg-[#1d232d] px-2 py-1 text-[10px] font-black tracking-[0.14em] text-white">
            PIN
          </div>
        )}

        {archived && (
          <div className="absolute bottom-7 right-6 text-[10px] font-black tracking-[0.18em] text-[#c4c8cd]">
            ARCHIVED
          </div>
        )}

        <div className="flex items-center justify-between text-[13px] font-bold text-[#a6a6a6]">
          <span>MESSAGE</span>
          <span>{time}</span>
        </div>
        <div className="mt-3 border-t border-dashed border-[#d8d8d8] pt-4 text-[17px] font-semibold leading-8 text-[#272727]">
          {text}
          <span className={`ml-1 inline-block h-6 w-[2px] translate-y-1 bg-[#333] ${printing ? "animate-pulse" : ""}`} />
        </div>
        <div className="mt-8 flex items-center justify-between text-[13px] font-bold text-[#d3d3d3]">
          <span>SERIES-9000</span>
          <span>ID: #{id}</span>
        </div>
        <div
          className="absolute inset-x-0 bottom-0 h-5 bg-white"
          style={{
            clipPath:
              "polygon(0 0, 3% 100%, 6% 0, 9% 100%, 12% 0, 15% 100%, 18% 0, 21% 100%, 24% 0, 27% 100%, 30% 0, 33% 100%, 36% 0, 39% 100%, 42% 0, 45% 100%, 48% 0, 51% 100%, 54% 0, 57% 100%, 60% 0, 63% 100%, 66% 0, 69% 100%, 72% 0, 75% 100%, 78% 0, 81% 100%, 84% 0, 87% 100%, 90% 0, 93% 100%, 96% 0, 100% 100%, 100% 0)",
          }}
        />
      </div>
    </div>
  );
}
