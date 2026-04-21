import { normalizeAIAnalysis } from './normalize';

export type ProviderType = 'ollama' | 'api';

type AnalyzePayload = {
  provider: ProviderType;
  model: string;
  endpoint?: string;
  apiKey?: string;
  text: string;
};

type AIAnalysis = {
  keywords: string[];
  structuredSummary: string;
  actionSteps: string[];
  promptTemplate: string;
};

function extractJson(text: string): AIAnalysis | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;

  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    if (!parsed || typeof parsed !== 'object') return null;

    return normalizeAIAnalysis(
      {
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map(String) : [],
        structuredSummary: typeof parsed.structuredSummary === 'string' ? parsed.structuredSummary : '',
        actionSteps: Array.isArray(parsed.actionSteps) ? parsed.actionSteps.map(String) : [],
        promptTemplate: typeof parsed.promptTemplate === 'string' ? parsed.promptTemplate : ''
      },
      text
    );
  } catch {
    return null;
  }
}

function buildPrompt(text: string) {
  return `请将以下碎片内容整理为 JSON，且只返回 JSON，不要解释。字段必须为：\n{\n  "keywords": string[],\n  "structuredSummary": string,\n  "actionSteps": string[],\n  "promptTemplate": string\n}\n\n碎片内容：${text}`;
}

async function callOllama(payload: AnalyzePayload): Promise<string> {
  const endpoint = (payload.endpoint || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const response = await fetch(`${endpoint}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(18000),
    body: JSON.stringify({
      model: payload.model || 'qwen2.5:7b',
      prompt: buildPrompt(payload.text),
      stream: false
    })
  });

  if (!response.ok) {
    throw new Error(`Ollama 请求失败: ${response.status}`);
  }

  const data = await response.json() as { response?: string };
  return data.response || '';
}

async function callApi(payload: AnalyzePayload): Promise<string> {
  const endpoint = payload.endpoint || 'https://api.openai.com/v1/chat/completions';
  if (!payload.apiKey) throw new Error('API Key 为空');

  const response = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(18000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${payload.apiKey}`
    },
    body: JSON.stringify({
      model: payload.model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: '你是结构化思维助手，只输出 JSON。' },
        { role: 'user', content: buildPrompt(payload.text) }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`API 请求失败: ${response.status}`);
  }

  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content || '';
}

async function withRetry(fn: () => Promise<string>) {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  throw lastError;
}

export async function analyzeByProvider(payload: AnalyzePayload): Promise<AIAnalysis> {
  try {
    const raw = payload.provider === 'ollama'
      ? await withRetry(() => callOllama(payload))
      : await withRetry(() => callApi(payload));

    return extractJson(raw) ?? normalizeAIAnalysis(null, payload.text);
  } catch {
    return normalizeAIAnalysis(null, payload.text);
  }
}
