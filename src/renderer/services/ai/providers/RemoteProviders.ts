import type { AIAnalysis, AIProvider, ProviderSettings } from '../types';
import type { Receipt } from '../../../domain/fragment/types';

function receiptText(receipts: Receipt[]) {
  return receipts.map((item) => item.text).join('；');
}

async function callRemote(receipts: Receipt[], settings: ProviderSettings): Promise<AIAnalysis> {
  const result = await window.fragmentApi.analyzeAI({
    provider: settings.providerType,
    model: settings.model,
    endpoint: settings.endpoint,
    apiKey: settings.apiKey,
    text: receiptText(receipts)
  });

  const parsed = result as AIAnalysis;
  return {
    keywords: parsed.keywords || [],
    structuredSummary: parsed.structuredSummary || '',
    actionSteps: parsed.actionSteps || [],
    promptTemplate: parsed.promptTemplate || ''
  };
}

export class OllamaProvider implements AIProvider {
  constructor(private readonly settings: ProviderSettings) {}

  async analyzeReceipts(receipts: Receipt[]): Promise<AIAnalysis> {
    return callRemote(receipts, this.settings);
  }

  async streamAnalyze(receipts: Receipt[], onChunk: (chunk: string) => void): Promise<AIAnalysis> {
    onChunk('连接本地 Ollama 服务...\n');
    onChunk(`模型: ${this.settings.model}\n`);
    const result = await this.analyzeReceipts(receipts);
    onChunk('已收到 Ollama 响应并完成结构化。\n');
    return result;
  }
}

export class ApiProvider implements AIProvider {
  constructor(private readonly settings: ProviderSettings) {}

  async analyzeReceipts(receipts: Receipt[]): Promise<AIAnalysis> {
    return callRemote(receipts, this.settings);
  }

  async streamAnalyze(receipts: Receipt[], onChunk: (chunk: string) => void): Promise<AIAnalysis> {
    onChunk('连接远程 API 服务...\n');
    onChunk(`模型: ${this.settings.model}\n`);
    const result = await this.analyzeReceipts(receipts);
    onChunk('已收到 API 响应并完成结构化。\n');
    return result;
  }
}
