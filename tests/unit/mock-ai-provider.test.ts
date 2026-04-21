import { describe, expect, test } from 'vitest';
import { MockAIProvider } from '../../src/renderer/services/ai/providers/MockAIProvider';

describe('MockAIProvider', () => {
  test('returns structured sections', async () => {
    const provider = new MockAIProvider();
    const result = await provider.analyzeReceipts([{ id: '1', text: '做一个复古灵感收集器', time: '09:00', x: 0, y: 0, rotation: 0, zone: '收件区', pinned: false }]);
    expect(result.structuredSummary.length).toBeGreaterThan(0);
    expect(result.promptTemplate).toContain('你是一个');
    expect(result.actionSteps.length).toBeGreaterThan(0);
  });
});
