type AIAnalysis = {
  keywords: string[];
  structuredSummary: string;
  actionSteps: string[];
  promptTemplate: string;
};

function fallbackAnalysis(text: string): AIAnalysis {
  const words = text
    .split(/[，。；、\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2)
    .slice(0, 6);

  return {
    keywords: words.length ? words : ['灵感', '结构化', '执行'],
    structuredSummary: `原始内容聚焦在：${words.slice(0, 3).join(' / ') || '核心主题'}。建议先收束问题定义，再把可执行动作按优先级排序。`,
    actionSteps: ['提取唯一目标', '归并同类碎片', '拆解为可验证步骤', '安排 24 小时复盘'],
    promptTemplate: `你是一个思维整理助手，请将以下内容进行结构化提炼并输出执行计划：\n${text}`
  };
}

export function normalizeAIAnalysis(input: Partial<AIAnalysis> | null | undefined, sourceText: string): AIAnalysis {
  const fallback = fallbackAnalysis(sourceText);
  if (!input) return fallback;

  const keywords = Array.isArray(input.keywords)
    ? Array.from(
        new Set(
          input.keywords
            .map((item) => String(item).trim())
            .filter((item) => item.length >= 2)
        )
      ).slice(0, 8)
    : [];

  const actionSteps = Array.isArray(input.actionSteps)
    ? input.actionSteps.map((item) => String(item).trim()).filter(Boolean).slice(0, 10)
    : [];

  const structuredSummary = typeof input.structuredSummary === 'string' ? input.structuredSummary.trim() : '';
  const promptTemplate = typeof input.promptTemplate === 'string' ? input.promptTemplate.trim() : '';

  if (!structuredSummary || !promptTemplate || actionSteps.length === 0) {
    return fallback;
  }

  return {
    keywords: keywords.length ? keywords : fallback.keywords,
    structuredSummary,
    actionSteps,
    promptTemplate
  };
}

