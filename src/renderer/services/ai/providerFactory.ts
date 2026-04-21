import { ApiProvider, OllamaProvider } from './providers/RemoteProviders';
import { MockAIProvider } from './providers/MockAIProvider';
import type { AIProvider, ProviderSettings } from './types';

export function createAIProvider(settings: ProviderSettings): AIProvider {
  if (settings.providerType === 'mock') return new MockAIProvider();
  if (settings.providerType === 'ollama') return new OllamaProvider(settings);
  return new ApiProvider(settings);
}
