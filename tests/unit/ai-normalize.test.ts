import { describe, expect, test } from 'vitest';
import { normalizeAIAnalysis } from '../../src/main/ai/normalize';

describe('normalizeAIAnalysis', () => {
  test('falls back when structured fields are missing', () => {
    const result = normalizeAIAnalysis({ keywords: [], structuredSummary: '', actionSteps: [], promptTemplate: '' }, '原始碎片文本');
    expect(result.structuredSummary.length).toBeGreaterThan(0);
    expect(result.actionSteps.length).toBeGreaterThan(0);
    expect(result.promptTemplate.length).toBeGreaterThan(0);
  });

  test('trims and limits keywords', () => {
    const result = normalizeAIAnalysis({ keywords: ['  a ', '产品', '产品', '执行', '策略', '复盘', '多余', '超出', '边界'], structuredSummary: 'ok', actionSteps: ['s1'], promptTemplate: 'p' }, 'x');
    expect(result.keywords.length).toBeLessThanOrEqual(8);
    expect(result.keywords).toContain('产品');
  });
});
