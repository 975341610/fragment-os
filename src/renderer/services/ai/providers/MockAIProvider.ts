import type { Receipt } from '../../../domain/fragment/types';
import type { AIAnalysis, AIProvider } from '../types';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class MockAIProvider implements AIProvider {
  async analyzeReceipts(receipts: Receipt[]): Promise<AIAnalysis> {
    const raw = receipts.map((item) => item.text).join('；');
    const words = raw.split(/[，。；、\s]+/).map((item) => item.trim()).filter((item) => item.length >= 2);
    const keywords = Array.from(new Set(words)).slice(0, 6);

    return {
      keywords: keywords.length ? keywords : ['灵感', '整理', '执行'],
      structuredSummary: `这些碎片主要围绕「${keywords.slice(0, 3).join(' / ') || '核心问题'}」。建议先统一目标，再按主题分组，最后补齐缺失信息。`,
      actionSteps: ['明确本次灵感想解决的唯一核心问题', '按主题把零散描述合并成 2-3 个方向', '为每个方向补上可验证的下一步动作', '在 24 小时内回看并删掉无效项'],
      promptTemplate: `你是一个产品与思维整理助手。请基于以下碎片内容，输出：\n1) 结构化总结\n2) 可执行任务列表\n3) 风险与优先级建议\n\n碎片原文：${raw}`
    };
  }

  async streamAnalyze(receipts: Receipt[], onChunk: (chunk: string) => void): Promise<AIAnalysis> {
    const result = await this.analyzeReceipts(receipts);
    const lines = [
      `正在读取 ${receipts.length} 张小票...`,
      `识别到关键词：${result.keywords.join(' / ')}`,
      '正在生成结构化内容...',
      '正在拆解可执行步骤...',
      'Prompt 模板已完成。'
    ];

    for (const line of lines) {
      onChunk(`${line}\n`);
      await sleep(220);
    }

    return result;
  }
}
