import type { FolderRecord } from '../../domain/fragment/types';

type Props = { folder: FolderRecord; onOpen: () => void; onRename: (name: string) => void };

export function FolderCard({ folder, onOpen, onRename }: Props) {
  return (
    <div className="absolute z-20 w-[180px] rounded-t-[8px] rounded-b-[14px] border border-[#b99f72] bg-[linear-gradient(180deg,#dcc08f,#c9ab78)] px-3 py-3 shadow-[0_10px_20px_rgba(84,61,26,0.2)]" style={{ left: folder.x, top: folder.y }}>
      <input value={folder.name} onChange={(event) => onRename(event.target.value)} className="w-full rounded bg-[#f4e8cf] px-2 py-1 text-[12px] font-semibold text-[#5c4a2e] outline-none" />
      <div className="mt-2 text-[11px] text-[#5e4a2c]">印章: {folder.documentIds.length} 份文档</div>
      <button onClick={onOpen} className="mt-2 w-full rounded bg-[#6d5430] py-2 text-[11px] font-black tracking-[0.12em] text-[#f7e8cf]">展开检阅</button>
    </div>
  );
}
