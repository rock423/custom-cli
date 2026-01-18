/**
 * Provider Factory
 * Creates LLM providers based on type and configuration
 */

import { LLMProvider, ProviderConfig, ProviderType } from './types.js';
import { GLMProvider } from './glm/index.js';
import { ClaudeProvider } from './claude/index.js';

export function createProvider(type: ProviderType, config: ProviderConfig): LLMProvider {
  switch (type) {
    case 'glm':
      return new GLMProvider(config);
    case 'claude':
      return new ClaudeProvider(config);
    default:
      throw new Error(`Unknown provider type: ${type}`);
  }
}

export function getProviderFromEnv(): { type: ProviderType; config: ProviderConfig } {
  // Check for GLM first (existing project compatibility)
  if (process.env.GLM_API_KEY) {
    return {
      type: 'glm',
      config: {
        apiKey: process.env.GLM_API_KEY,
        baseUrl: process.env.GLM_API_URL,
        timeout: process.env.GLM_TIMEOUT ? parseInt(process.env.GLM_TIMEOUT) : undefined,
      },
    };
  }

  // Check for Claude/Anthropic
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      type: 'claude',
      config: {
        apiKey: process.env.ANTHROPIC_API_KEY,
        baseUrl: process.env.ANTHROPIC_BASE_URL,
      },
    };
  }

  throw new Error(
    'No LLM provider configured. Set GLM_API_KEY or ANTHROPIC_API_KEY environment variable.'
  );
}

export function detectAvailableProviders(): ProviderType[] {
  const available: ProviderType[] = [];

  if (process.env.GLM_API_KEY) {
    available.push('glm');
  }

  if (process.env.ANTHROPIC_API_KEY) {
    available.push('claude');
  }

  return available;
}

export * from './types.js';
export { GLMProvider } from './glm/index.js';
export { ClaudeProvider } from './claude/index.js';
