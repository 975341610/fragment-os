import type { Receipt } from '../../domain/fragment/types';

export type AIAnalysis = {
  keywords: string[];
  structuredSummary: string;
  actionSteps: string[];
  promptTemplate: string;
};

export type AIProviderType = 'mock' | 'ollama' | 'api';

export type ProviderSettings = {
  providerType: AIProviderType;
  model: string;
  endpoint: string;
  apiKey: string;
};

export interface AIProvider {
  analyzeReceipts(receipts: Receipt[]): Promise<AIAnalysis>;
  streamAnalyze(receipts: Receipt[], onChunk: (chunk: string) => void): Promise<AIAnalysis>;
}
