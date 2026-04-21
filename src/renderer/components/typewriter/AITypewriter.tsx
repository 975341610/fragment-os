import type { AIProviderType, ProviderSettings } from '../../services/ai/types';

type Props = {
  streamLog: string;
  processing: boolean;
  selectedCount: number;
  settings: ProviderSettings;
  onSettingsChange: (patch: Partial<ProviderSettings>) => void;
  onProcess: () => void;
};

const providerLabel: Record<AIProviderType, string> = {
  mock: '本地模拟 AI',
  ollama: 'Ollama 本地模型',
  api: 'API Key 服务'
};

export function AITypewriter({ streamLog, processing, selectedCount, settings, onSettingsChange, onProcess }: Props) {
  return (
    <div className="w-[520px] rounded-[24px] border border-[#b8a27b] bg-[linear-gradient(180deg,#f6e6c8,#e6d2ae)] p-4 shadow-[0_16px_35px_rgba(90,70,35,0.16)]">
      <div className="text-[11px] font-black tracking-[0.16em] text-[#71582f]">AI 复古打字机</div>

      <div className="mt-3 rounded-[12px] bg-[#f9edd6] p-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-[#6e5838]">
            Provider
            <select
              value={settings.providerType}
              onChange={(event) => onSettingsChange({ providerType: event.target.value as AIProviderType })}
              className="mt-1 w-full rounded border border-[#d9c4a0] bg-white px-2 py-2 text-[12px]"
            >
              <option value="mock">{providerLabel.mock}</option>
              <option value="ollama">{providerLabel.ollama}</option>
              <option value="api">{providerLabel.api}</option>
            </select>
          </label>
          <label className="text-[11px] text-[#6e5838]">
            模型
            <input
              value={settings.model}
              onChange={(event) => onSettingsChange({ model: event.target.value })}
              className="mt-1 w-full rounded border border-[#d9c4a0] bg-white px-2 py-2 text-[12px]"
            />
          </label>
        </div>

        {settings.providerType !== 'mock' && (
          <>
            <label className="mt-2 block text-[11px] text-[#6e5838]">
              接口地址
              <input
                value={settings.endpoint}
                onChange={(event) => onSettingsChange({ endpoint: event.target.value })}
                className="mt-1 w-full rounded border border-[#d9c4a0] bg-white px-2 py-2 text-[12px]"
              />
            </label>
            {settings.providerType === 'api' && (
              <label className="mt-2 block text-[11px] text-[#6e5838]">
                API Key
                <input
                  type="password"
                  value={settings.apiKey}
                  onChange={(event) => onSettingsChange({ apiKey: event.target.value })}
                  className="mt-1 w-full rounded border border-[#d9c4a0] bg-white px-2 py-2 text-[12px]"
                />
              </label>
            )}
          </>
        )}
      </div>

      <div className="mt-3 min-h-[152px] whitespace-pre-wrap rounded-[14px] bg-[#3a3122] p-3 font-mono text-[12px] leading-6 text-[#b8f7aa]">
        {streamLog || '等待投喂小票...'}
      </div>

      <button
        onClick={onProcess}
        disabled={selectedCount === 0 || processing}
        className="mt-3 w-full rounded-[12px] bg-[#3d2d1a] px-3 py-3 text-[13px] font-black tracking-[0.12em] text-[#f5deb4] disabled:opacity-50"
      >
        {processing ? 'PROCESSING...' : `投喂 ${selectedCount} 张小票`}
      </button>
    </div>
  );
}
