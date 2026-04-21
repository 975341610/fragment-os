import { useState, useRef, useEffect, type Dispatch, type SetStateAction } from "react";
import { motion, AnimatePresence, useDragControls, type PanInfo, type DragControls } from "framer-motion";

// ================= 1. 数据结构与持久化 Hook =================
type Receipt = { id: string; text: string; x: number; y: number; status: "idle" | "consumed" };
type DocumentPaper = { id: string; sourceReceiptIds: string[]; fullContent: string; x: number; y: number; folderId?: string; isTyping: boolean };
type Folder = { id: string; name: string; x: number; y: number };

const getViewport = () => {
  if (typeof window === "undefined") return { width: 1440, height: 900 };
  return { width: window.innerWidth, height: window.innerHeight };
};

// 自定义 Hook：带缓存的状态管理
function useStickyState<T>(defaultValue: T, key: string): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    if (typeof window !== "undefined") {
      const stickyValue = window.localStorage.getItem(key);
      return stickyValue !== null ? JSON.parse(stickyValue) : defaultValue;
    }
    return defaultValue;
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  }, [key, value]);

  return [value, setValue];
}

const { height: defaultHeight } = getViewport();
const defaultFolders: Folder[] = [
  { id: "f-1", name: "PRODUCT IDEAS", x: 60, y: defaultHeight - 240 },
  { id: "f-2", name: "RANDOM THOUGHTS", x: 340, y: defaultHeight - 240 },
];

// ================= 2. 主体 OS 桌面组件 =================
export default function FragmentDeskOS() {
  // 持久化状态
  const [receipts, setReceipts] = useStickyState<Receipt[]>([], "desk-receipts");
  const [documents, setDocuments] = useStickyState<DocumentPaper[]>([], "desk-docs");
  const [folders, setFolders] = useStickyState<Folder[]>(defaultFolders, "desk-folders");

  // 临时交互状态
  const [draft, setDraft] = useState("");
  const [isPrinting, setIsPrinting] = useState(false);
  const [machineState, setMachineState] = useState<"idle" | "swallowing" | "typing">("idle");
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);

  const typewriterRef = useRef<HTMLDivElement>(null);
  const trashRef = useRef<HTMLDivElement>(null);
  const folderRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // --- 动作 1：热敏打印机打印新灵感 ---
  const handlePrint = () => {
    if (!draft.trim() || isPrinting) return;
    setIsPrinting(true);
    window.setTimeout(() => {
      const { width, height } = getViewport();
      const newReceipt: Receipt = {
        id: `r-${Date.now()}`,
        text: draft.trim(),
        x: width / 2 - 130 + (Math.random() * 40 - 20),
        y: height - 280,
        status: "idle",
      };
      setReceipts((prev) => [...prev, newReceipt]);
      setDraft("");
      setIsPrinting(false);
    }, 600);
  };

  // --- 动作 2：拖拽小票碰撞检测 (打字机 & 废纸篓) ---
  const handleReceiptDragEnd = (id: string, info: PanInfo) => {
    const dropX = info.point.x;
    const dropY = info.point.y;

    // 检查是否扔进废纸篓
    const trash = trashRef.current?.getBoundingClientRect();
    if (trash && dropX >= trash.left && dropX <= trash.right && dropY >= trash.top && dropY <= trash.bottom) {
      setReceipts((prev) => prev.filter((r) => r.id !== id));
      return;
    }

    // 检查是否喂给打字机
    const typewriter = typewriterRef.current?.getBoundingClientRect();
    if (
      typewriter &&
      machineState === "idle" &&
      dropX >= typewriter.left &&
      dropX <= typewriter.right &&
      dropY >= typewriter.top - 50 &&
      dropY <= typewriter.bottom + 50
    ) {
      swallowReceipt(id);
    } else {
      setReceipts((prev) => prev.map((r) => (r.id === id ? { ...r, x: r.x + info.offset.x, y: r.y + info.offset.y } : r)));
    }
  };

  // --- 动作 3：打字机吞噬并触发大纸张生成 ---
  const swallowReceipt = (id: string) => {
    setMachineState("swallowing");
    setReceipts((prev) => prev.map((r) => (r.id === id ? { ...r, status: "consumed" } : r)));

    window.setTimeout(() => {
      setMachineState("typing");
      const { width } = getViewport();
      const newDoc: DocumentPaper = {
        id: `doc-${Date.now()}`,
        sourceReceiptIds: [id],
        fullContent: "",
        x: width / 2 - 210,
        y: 180,
        isTyping: true,
      };
      setDocuments((prev) => [...prev, newDoc]);
    }, 800);
  };

  // --- 动作 4：拖拽大纸张碰撞检测 (归档进文件夹) ---
  const handleDocDragEnd = (docId: string, info: PanInfo) => {
    let droppedInFolder = false;
    for (const folder of folders) {
      const el = folderRefs.current[folder.id];
      if (el) {
        const rect = el.getBoundingClientRect();
        if (info.point.x >= rect.left && info.point.x <= rect.right && info.point.y >= rect.top && info.point.y <= rect.bottom) {
          setDocuments((prev) => prev.map((d) => (d.id === docId ? { ...d, folderId: folder.id } : d)));
          droppedInFolder = true;
          break;
        }
      }
    }
    if (!droppedInFolder) {
      setDocuments((prev) => prev.map((d) => (d.id === docId ? { ...d, x: d.x + info.offset.x, y: d.y + info.offset.y } : d)));
    }
  };

  // 清空整个桌面（物理重启按钮）
  const resetDesk = () => {
    if (typeof window !== "undefined" && window.confirm("确定要清空桌面所有纸张和文件夹内容吗？")) {
      setReceipts([]);
      setDocuments([]);
      setFolders(defaultFolders);
    }
  };

  const viewport = getViewport();

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#e5e0d8] font-sans text-[#2c2c2c] selection:bg-[#d6caba]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_12%,rgba(255,255,255,0.24),transparent_24%),linear-gradient(180deg,#e8e2d9_0%,#dfd7cc_100%)]" />
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none" style={{ backgroundImage: "radial-gradient(circle, #746a5e 0.8px, transparent 0.8px)", backgroundSize: "18px 18px" }} />

      {/* ================= [UI] 顶部：复古打字机引擎 ================= */}
      <div className="absolute top-8 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
        <motion.div ref={typewriterRef} animate={{ y: machineState === "typing" ? [0, -2, 0, 1, 0] : 0 }} transition={{ repeat: machineState === "typing" ? Infinity : 0, duration: 0.15 }} className="relative w-[480px] h-[120px] flex flex-col items-center pointer-events-auto">
          <div className="w-[420px] h-[60px] bg-[#2a2d34] rounded-t-xl shadow-[0_15px_30px_rgba(0,0,0,0.3)] border-t border-[#4a4d54] flex justify-center items-end pb-2 relative z-20">
            <div className="w-[360px] h-[8px] bg-[#111] rounded-full flex items-center justify-center">
              <div className="w-[340px] h-[2px] bg-black/80" />
            </div>
            <div className="absolute right-6 top-4 flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${machineState === "idle" ? "bg-green-500" : machineState === "swallowing" ? "bg-yellow-500" : "bg-red-500 animate-pulse"} shadow-sm`} />
              <span className="text-[9px] font-mono text-[#888] tracking-widest uppercase">{machineState}</span>
            </div>
            <div className="absolute left-6 top-4 text-[10px] font-mono text-[#555] font-bold tracking-widest">SERIES 9000</div>
          </div>
          <div className="w-[480px] h-[60px] bg-[#1e2025] rounded-b-3xl shadow-[0_20px_40px_rgba(0,0,0,0.4)] border-t-[4px] border-[#111] z-30 flex items-center justify-center">
            <span className="text-[#333] font-mono text-[10px] tracking-[0.3em] font-bold">THE AI TYPEWRITER</span>
          </div>
        </motion.div>
      </div>

      {/* ================= [UI] 底部：热敏打印机 (录入源) ================= */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 w-[500px]">
        <div className="bg-gradient-to-b from-[#8ddd3c] to-[#76bf31] p-6 rounded-[32px] shadow-[0_20px_40px_rgba(102,153,40,0.2),inset_0_2px_0_rgba(255,255,255,0.3)] border border-[#5b8d1e]">
          <div className="flex justify-between items-center mb-3 px-2">
            <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-[#ff684f]" /><span className="text-[10px] font-mono font-bold text-[#365b18]">INPUT BUFFER</span></div>
            <span className="text-[10px] font-mono text-[#365b18]">{draft.length}/140</span>
          </div>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 140))}
            placeholder="记下一闪而过的念头..."
            className="w-full h-[80px] bg-[#0a120b] text-[#41a243] font-mono text-[16px] p-4 rounded-xl resize-none outline-none shadow-[inset_0_0_20px_rgba(44,105,33,0.2)] placeholder:text-[#244d1f]"
          />
          <div className="flex justify-end mt-4">
            <button onClick={handlePrint} disabled={!draft.trim() || isPrinting} className="px-8 py-3 bg-[#ff6d1d] text-[#4a1c03] font-black tracking-widest rounded-xl shadow-[0_6px_0_#d85a12] active:translate-y-[6px] active:shadow-none transition-all disabled:opacity-50">
              PRINT 🖨
            </button>
          </div>
        </div>
        <motion.div animate={{ height: isPrinting ? 40 : 0 }} className="w-[260px] mx-auto bg-white shadow-xl rounded-b-sm -mt-2 -z-10 relative" />
      </div>

      {/* ================= [UI] 左下角：牛皮纸文件夹 ================= */}
      {folders.map((folder) => {
        const docCount = documents.filter((d) => d.folderId === folder.id).length;
        return (
          <motion.div
            key={folder.id}
            ref={(el) => {
              folderRefs.current[folder.id] = el;
            }}
            initial={{ x: folder.x, y: folder.y }}
            animate={{ x: folder.x, y: folder.y }}
            drag
            dragMomentum={false}
            onDragEnd={(_, info) => setFolders((prev) => prev.map((f) => (f.id === folder.id ? { ...f, x: f.x + info.offset.x, y: f.y + info.offset.y } : f)))}
            whileHover={{ scale: 1.02 }}
            onDoubleClick={() => setOpenFolderId(folder.id)}
            className="absolute z-10 w-[240px] h-[160px] cursor-pointer"
            style={{ left: 0, top: 0 }}
          >
            <div className="absolute top-0 left-[10px] w-[80px] h-[20px] bg-[#cba372] rounded-t-md border-t border-x border-[#b58b56]" />
            <div className="absolute top-[18px] w-full h-[142px] bg-[#dcb484] rounded-md shadow-[0_10px_20px_rgba(0,0,0,0.15)] border border-[#c29b69] flex items-center justify-center">
              <div className="absolute top-4 left-1/2 -translate-x-1/2 w-[160px] h-[30px] bg-[#f4f0cb] shadow-sm rotate-[2deg] flex items-center justify-center border-y border-[#e0dcbd] opacity-90">
                <span className="font-mono text-[13px] font-bold text-[#4a4538] uppercase truncate px-2">{folder.name}</span>
              </div>
              <div className="absolute bottom-3 right-4 w-12 h-12 border-2 border-red-600/60 rounded-full flex flex-col items-center justify-center rotate-[-15deg] opacity-70">
                <span className="text-[8px] text-red-600/80 font-bold">DOCS</span><span className="text-[14px] text-red-600/80 font-black">{docCount}</span>
              </div>
              <p className="absolute bottom-3 left-4 text-[9px] text-[#a67c4d] font-mono">双击翻阅</p>
            </div>
          </motion.div>
        );
      })}

      {/* ================= [UI] 右下角：物理废纸篓 ================= */}
      <div ref={trashRef} onDoubleClick={resetDesk} className="absolute bottom-10 right-10 w-[120px] h-[140px] border-2 border-dashed border-[#a89f91] rounded-lg flex flex-col items-center justify-center opacity-50 hover:opacity-100 transition-opacity cursor-pointer">
        <span className="text-4xl mb-2">🗑️</span>
        <span className="text-[10px] font-bold text-[#8b7355] font-mono text-center">拖入销毁<br />双击清空桌子</span>
      </div>

      {/* ================= [UI] 画布层：散落的热敏小票 ================= */}
      <AnimatePresence>
        {receipts.filter((r) => r.status === "idle").map((receipt) => (
          <motion.div
            key={receipt.id}
            drag
            dragMomentum={false}
            onDragEnd={(_, info) => handleReceiptDragEnd(receipt.id, info)}
            initial={{ x: receipt.x, y: receipt.y, scale: 0.8, opacity: 0 }}
            animate={{ x: receipt.x, y: receipt.y, scale: 1, opacity: 1 }}
            exit={{ x: viewport.width / 2 - 130, y: 100, scale: 0.3, opacity: 0, rotate: 0 }}
            whileHover={{ scale: 1.05 }}
            whileDrag={{ scale: 1.1, zIndex: 60, rotate: 2, cursor: "grabbing" }}
            className="absolute cursor-grab shadow-[0_10px_20px_rgba(0,0,0,0.08)] bg-white border-t-4 border-[#ff9157] w-[260px] p-5 pb-8 rounded-sm select-none"
            style={{ left: 0, top: 0 }}
          >
            <div className="flex justify-between text-[#b3b3b3] text-[10px] font-bold mb-3 border-b border-dashed border-[#e0e0e0] pb-2">
              <span>FRAGMENT</span><span>#{receipt.id.slice(-4)}</span>
            </div>
            <p className="text-[15px] font-medium leading-relaxed text-[#3a3a3a]">{receipt.text}</p>
            <div className="absolute inset-x-0 bottom-0 h-3 bg-white" style={{ clipPath: "polygon(0 0, 5% 100%, 10% 0, 15% 100%, 20% 0, 25% 100%, 30% 0, 35% 100%, 40% 0, 45% 100%, 50% 0, 55% 100%, 60% 0, 65% 100%, 70% 0, 75% 100%, 80% 0, 85% 100%, 90% 0, 95% 100%, 100% 0)" }} />
          </motion.div>
        ))}
      </AnimatePresence>

      {/* ================= [UI] 画布层：打字机产出的大纸张 ================= */}
      <AnimatePresence>
        {documents.filter((d) => !d.folderId).map((doc) => {
          const sourceText = receipts.find((r) => r.id === doc.sourceReceiptIds[0])?.text || "";
          return (
            <StreamingDocument
              key={doc.id}
              doc={doc}
              sourceText={sourceText}
              onFinish={(finalText: string) => {
                setMachineState("idle");
                setDocuments((prev) => prev.map((d) => (d.id === doc.id ? { ...d, fullContent: finalText, isTyping: false } : d)));
              }}
              onContentChange={(val: string) => setDocuments((prev) => prev.map((d) => (d.id === doc.id ? { ...d, fullContent: val } : d)))}
              onDragEnd={(info: PanInfo) => handleDocDragEnd(doc.id, info)}
            />
          );
        })}
      </AnimatePresence>

      {/* ================= [UI] 阅览室：文件夹全屏双开门 ================= */}
      <AnimatePresence>
        {openFolderId && (
          <FolderModal
            folder={folders.find((f) => f.id === openFolderId)!}
            docs={documents.filter((d) => d.folderId === openFolderId)}
            receipts={receipts}
            onClose={() => setOpenFolderId(null)}
            onUpdateDoc={(id: string, val: string) => setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, fullContent: val } : d)))}
            onUpdateFolderName={(val: string) => setFolders((prev) => prev.map((f) => (f.id === openFolderId ? { ...f, name: val } : f)))}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ============== 子组件 1：带 AI 模拟生成逻辑的大纸张 ==============
function StreamingDocument({
  doc,
  sourceText,
  onFinish,
  onContentChange,
  onDragEnd,
}: {
  doc: DocumentPaper;
  sourceText: string;
  onFinish: (finalText: string) => void;
  onContentChange: (val: string) => void;
  onDragEnd: (info: PanInfo) => void;
}) {
  const [displayedText, setDisplayedText] = useState(doc.isTyping ? "" : doc.fullContent);
  const controls = useDragControls();

  useEffect(() => {
    if (!doc.isTyping) return;

    const generateMockAIResponse = () => {
      const keywords = sourceText.length > 5 ? sourceText.slice(0, 5) + "..." : "核心概念";
      return `【 TYPEWRITER 结构化报告 】\n\n[原始碎片]：\n${sourceText}\n\n[高频词汇]：\n#${keywords} #交互 #灵感\n\n[行动拆解]：\n[ ] 将该想法细化为可用产品\n[ ] 检查视觉拟物化程度\n[ ] 编写对应的代码逻辑\n\n[AI 建议 Prompt]：\n"请作为一个经验丰富的产品经理，围绕【${keywords}】帮我输出一份交互说明文档..."\n\n[个人备注（可编辑）]：\n`;
    };

    const targetText = generateMockAIResponse();
    const textArray = targetText.split("");
    let currentIndex = 0;

    const interval = window.setInterval(() => {
      if (currentIndex < textArray.length - 1) {
        setDisplayedText((prev) => prev + textArray[currentIndex]);
        currentIndex += 1;
      } else {
        window.clearInterval(interval);
        onFinish(targetText);
      }
    }, 15);

    return () => window.clearInterval(interval);
  }, [doc.isTyping, sourceText, onFinish]);

  return (
    <motion.div
      drag
      dragControls={controls}
      dragListener={false}
      dragMomentum={false}
      onDragEnd={(_, info) => !doc.isTyping && onDragEnd(info)}
      initial={{ opacity: 0, y: doc.y - 80, x: doc.x, scaleY: 0.2, transformOrigin: "top center" }}
      animate={{ opacity: 1, x: doc.x, y: doc.y, scaleY: 1 }}
      exit={{ scale: 0.2, opacity: 0, transition: { duration: 0.4 } }}
      transition={{ type: "spring", stiffness: 150, damping: 20 }}
      className="absolute z-20 w-[440px] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] flex flex-col bg-[#fbf8f1] rounded-sm"
      style={{ left: 0, top: 0, minHeight: doc.isTyping ? "auto" : "500px" }}
    >
      <div className="absolute top-0 left-0 w-full h-[30px] cursor-grab active:cursor-grabbing flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity z-30" onPointerDown={(e) => !doc.isTyping && controls.start(e)}>
        <div className="w-[150px] h-[8px] rounded-full bg-gradient-to-b from-[#e2e0d9] to-[#c2bfb8] shadow-sm border border-[#a8a59f]" />
      </div>

      <div className="flex-1 p-8 pt-6">
        <div className="w-full flex justify-between items-center pb-4 mb-4 border-b border-[#e5dfd3]">
          <div className="w-8 h-8 rounded-full border border-[#d6caba] flex items-center justify-center"><span className="text-xs">📎</span></div>
          <span className="text-[10px] text-[#a89f91] font-mono tracking-widest px-2 py-1 bg-[#f4f0e6] rounded-sm">{doc.isTyping ? "PRINTING..." : "READY TO ARCHIVE"}</span>
        </div>
        {doc.isTyping ? (
          <div className="w-full font-mono text-[14px] leading-[1.8] text-[#332f2a] whitespace-pre-wrap">
            {displayedText}<motion.span animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 0.8 }} className="inline-block w-2 h-[1em] bg-[#332f2a] ml-1 align-middle" />
          </div>
        ) : (
          <textarea value={doc.fullContent} onChange={(e) => onContentChange(e.target.value)} className="w-full h-[400px] bg-transparent resize-none outline-none font-mono text-[14px] leading-[1.8] text-[#332f2a]" spellCheck={false} />
        )}
      </div>
      <div className="absolute inset-x-0 bottom-[-5px] h-3 bg-[#fbf8f1]" style={{ clipPath: "polygon(0 0, 2% 100%, 4% 0, 6% 100%, 8% 0, 10% 100%, 12% 0, 14% 100%, 16% 0, 18% 100%, 20% 0, 22% 100%, 24% 0, 26% 100%, 28% 0, 30% 100%, 32% 0, 34% 100%, 36% 0, 38% 100%, 40% 0, 42% 100%, 44% 0, 46% 100%, 48% 0, 50% 100%, 52% 0, 54% 100%, 56% 0, 58% 100%, 60% 0, 62% 100%, 64% 0, 66% 100%, 68% 0, 70% 100%, 72% 0, 74% 100%, 76% 0, 78% 100%, 80% 0, 82% 100%, 84% 0, 86% 100%, 88% 0, 90% 100%, 92% 0, 94% 100%, 96% 0, 98% 100%, 100% 0)" }} />
    </motion.div>
  );
}

// ============== 子组件 2：双开门文件夹 Modal ==============
function FolderModal({ folder, docs, receipts, onClose, onUpdateDoc, onUpdateFolderName }: any) {
  const [activeDocId, setActiveDocId] = useState<string | null>(docs[0]?.id || null);
  const [isEditingName, setIsEditingName] = useState(false);
  const activeDoc = docs.find((d: any) => d.id === activeDocId);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 50 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 50 }}
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-10"
    >
      <div className="relative w-full max-w-[1200px] h-[800px] bg-[#dcb484] rounded-xl shadow-[0_40px_80px_rgba(0,0,0,0.4)] border border-[#b58b56] flex overflow-hidden">
        <div className="absolute top-0 bottom-0 left-1/2 w-[30px] -translate-x-1/2 bg-[linear-gradient(90deg,rgba(0,0,0,0.1),transparent,rgba(0,0,0,0.15))] shadow-[inset_0_0_15px_rgba(0,0,0,0.2)] z-10 flex flex-col justify-evenly py-10 items-center">
          <div className="w-6 h-6 rounded-full border-4 border-[#888] shadow-inner" />
          <div className="w-6 h-6 rounded-full border-4 border-[#888] shadow-inner" />
          <div className="w-6 h-6 rounded-full border-4 border-[#888] shadow-inner" />
        </div>

        <div className="w-1/2 h-full p-8 overflow-y-auto bg-[#e4c298] custom-scrollbar">
          <div className="flex justify-between items-end mb-8 border-b border-[#cba372] pb-4">
            <div className="flex flex-col">
              <span className="text-xs text-[#a67c4d] font-mono mb-1">FOLDER REF: {folder.id.toUpperCase()}</span>
              {isEditingName ? (
                <input
                  autoFocus
                  type="text"
                  value={folder.name}
                  onChange={(e) => onUpdateFolderName(e.target.value.toUpperCase())}
                  onBlur={() => setIsEditingName(false)}
                  onKeyDown={(e) => e.key === "Enter" && setIsEditingName(false)}
                  className="bg-[#f4f0cb] px-2 py-1 outline-none font-mono text-2xl font-bold text-[#4a4538] border-y border-[#e0dcbd]"
                />
              ) : (
                <h2 onDoubleClick={() => setIsEditingName(true)} className="font-mono text-2xl font-bold text-[#4a4538] cursor-text bg-[#f4f0cb] px-2 py-1 border-y border-[#e0dcbd] relative inline-block" title="双击修改卷宗名称">
                  {folder.name}
                  <div className="absolute -left-1 top-0 bottom-0 w-2 bg-[#e4c298]" style={{ clipPath: "polygon(0 0, 100% 10%, 80% 50%, 100% 90%, 0 100%)" }} />
                  <div className="absolute -right-1 top-0 bottom-0 w-2 bg-[#e4c298]" style={{ clipPath: "polygon(100% 0, 0 10%, 20% 50%, 0 90%, 100% 100%)" }} />
                </h2>
              )}
            </div>
            <button onClick={onClose} className="px-4 py-2 bg-[#5c472d] text-[#e4c298] font-bold font-mono text-sm rounded shadow-[0_4px_0_#43331f] active:translate-y-[4px] active:shadow-none transition-all">合拢卷宗</button>
          </div>

          {docs.length === 0 ? (
            <div className="flex items-center justify-center h-[50%] opacity-50 font-mono text-[#5c472d]">左侧原料堆暂无数据...</div>
          ) : (
            <div className="flex flex-col gap-6 pb-12">
              {docs.map((doc: any) => {
                const isActive = doc.id === activeDocId;
                const relatedReceipts = receipts.filter((r: any) => doc.sourceReceiptIds.includes(r.id));

                return (
                  <div key={doc.id} onClick={() => setActiveDocId(doc.id)} className={`relative cursor-pointer transition-all duration-300 ${isActive ? "translate-x-4" : "hover:translate-x-2 opacity-60 hover:opacity-90"}`}>
                    <div className="absolute -left-4 top-4 z-20 w-8 h-12 border-2 border-gray-400 rounded-full bg-transparent shadow-[2px_2px_4px_rgba(0,0,0,0.15)] -rotate-[20deg] pointer-events-none" />

                    <div className="pl-4 pt-2">
                      {relatedReceipts.length > 0 ? relatedReceipts.map((r: any, idx: number) => (
                        <div key={r.id} className="relative bg-white p-4 pb-6 w-[80%] rounded-sm shadow-md border-t-4 border-[#ff9157]" style={{ marginTop: idx === 0 ? "0" : "-25px", transform: `rotate(${idx % 2 === 0 ? 1 : -1}deg)`, zIndex: 10 - idx }}>
                          <div className="text-[9px] font-bold text-[#b3b3b3] mb-2 border-b border-dashed border-[#e0e0e0] pb-1 flex justify-between">
                            <span>FRAGMENT</span><span>#{r.id.slice(-4)}</span>
                          </div>
                          <p className="text-[13px] text-[#333] line-clamp-3 leading-relaxed">{r.text}</p>
                          <div className="absolute inset-x-0 bottom-0 h-2 bg-white" style={{ clipPath: "polygon(0 0, 5% 100%, 10% 0, 15% 100%, 20% 0, 25% 100%, 30% 0, 35% 100%, 40% 0, 45% 100%, 50% 0, 55% 100%, 60% 0, 65% 100%, 70% 0, 75% 100%, 80% 0, 85% 100%, 90% 0, 95% 100%, 100% 0)" }} />
                        </div>
                      )) : (
                        <div className="bg-white/50 p-4 border border-dashed border-[#cba372] text-[#8c673b] text-sm">关联的原片已被销毁</div>
                      )}
                    </div>

                    {isActive && <div className="absolute right-6 top-1/2 -translate-y-1/2 text-[#5c472d] font-bold text-xl drop-shadow-md">➔</div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="w-1/2 h-full p-10 bg-[#dfb88e] flex items-center justify-center shadow-[-10px_0_20px_rgba(0,0,0,0.1)] relative z-20">
          {activeDoc ? (
            <motion.div key={activeDoc.id} initial={{ opacity: 0, x: 20, rotateY: -10 }} animate={{ opacity: 1, x: 0, rotateY: 0 }} className="w-full max-w-[480px] h-[90%] bg-[#fbf8f1] shadow-[0_20px_50px_rgba(0,0,0,0.2)] flex flex-col relative">
              <div className="absolute top-[-12px] left-1/2 -translate-x-1/2 w-[120px] h-[24px] bg-gradient-to-b from-[#e2e0d9] to-[#b2afa8] shadow-[0_4px_10px_rgba(0,0,0,0.3)] border border-[#88857f] rounded-sm z-30 flex items-center justify-between px-2">
                <div className="w-3 h-3 rounded-full bg-[#111] shadow-inner border border-[#333]" />
                <div className="w-3 h-3 rounded-full bg-[#111] shadow-inner border border-[#333]" />
              </div>

              <div className="flex-1 p-10 pt-12 flex flex-col">
                <div className="w-full flex justify-between pb-4 border-b border-[#e5dfd3] mb-6">
                  <span className="text-[10px] text-[#a89f91] font-mono tracking-widest bg-[#f4f0e6] px-2 py-1 rounded-sm">DOCUMENT REF: #{activeDoc.id.slice(-4)}</span>
                  <span className="text-[10px] text-[#a89f91] font-mono tracking-widest">EDITABLE</span>
                </div>
                <textarea value={activeDoc.fullContent} onChange={(e) => onUpdateDoc(activeDoc.id, e.target.value)} className="w-full flex-1 bg-transparent resize-none outline-none font-mono text-[15px] leading-[1.8] text-[#332f2a] custom-scrollbar" spellCheck={false} />
              </div>
            </motion.div>
          ) : (
            <div className="text-[#a68662] font-mono tracking-widest flex flex-col items-center">
              <span className="text-4xl mb-4 opacity-40">📝</span>
              <p className="font-bold text-lg">当前卷宗为空</p>
              <p className="text-xs opacity-60 mt-2">请在桌面将打字机生成的报告拖入此文件夹</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(0,0,0,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: rgba(0,0,0,0.2); }
      `}</style>
    </motion.div>
  );
}
