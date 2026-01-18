/**
 * Base Provider Implementation
 * Abstract class with common functionality for all LLM providers
 */

import {
  LLMProvider,
  LLMCompletionRequest,
  LLMCompletionResponse,
  LLMStreamChunk,
  LLMMessage,
  ModelConfig,
  ProviderCapabilities,
  ProviderConfig,
} from './types.js';
import { createLogger, Logger } from '../utils/logger.js';

export abstract class BaseProvider implements LLMProvider {
  abstract readonly name: string;
  abstract readonly models: ModelConfig[];
  abstract readonly capabilities: ProviderCapabilities;

  protected config: ProviderConfig;
  protected logger: Logger;

  constructor(config: ProviderConfig) {
    this.config = config;
    this.logger = createLogger(`provider`);
  }

  abstract complete(request: LLMCompletionRequest): Promise<LLMCompletionResponse>;
  abstract stream(request: LLMCompletionRequest): AsyncIterable<LLMStreamChunk>;
  abstract ping(): Promise<boolean>;

  getModel(modelId?: string): ModelConfig {
    const id = modelId ?? this.models[0].id;
    const model = this.models.find(m => m.id === id);
    if (!model) {
      throw new Error(`Unknown model: ${id}. Available: ${this.models.map(m => m.id).join(', ')}`);
    }
    return model;
  }

  protected async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries = this.config.maxRetries ?? 3
  ): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(`Attempt ${attempt}/${maxRetries} failed: ${lastError.message}`);

        if (attempt < maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
          await this.sleep(delay);
        }
      }
    }

    throw lastError;
  }

  protected sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  protected normalizeMessages(messages: LLMMessage[]): LLMMessage[] {
    return messages;
  }

  protected extractTextContent(content: LLMCompletionResponse['content']): string {
    return content
      .filter(block => block.type === 'text')
      .map(block => block.text ?? '')
      .join('\n');
  }
}
