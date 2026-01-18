/**
 * Claude Provider
 * Provider implementation for Anthropic Claude API
 */

import Anthropic from '@anthropic-ai/sdk';
import { BaseProvider } from '../base-provider.js';
import {
  LLMCompletionRequest,
  LLMCompletionResponse,
  LLMStreamChunk,
  LLMMessage,
  ContentBlock,
  ModelConfig,
  ProviderCapabilities,
  ProviderConfig,
  ToolDefinition,
} from '../types.js';

export class ClaudeProvider extends BaseProvider {
  readonly name = 'claude';

  readonly models: ModelConfig[] = [
    {
      id: 'claude-sonnet-4-20250514',
      name: 'Claude Sonnet 4',
      contextWindow: 200000,
      maxOutputTokens: 16384,
      supportsVision: true,
      supportsTools: true,
      costPer1kInput: 0.003,
      costPer1kOutput: 0.015,
    },
    {
      id: 'claude-opus-4-20250514',
      name: 'Claude Opus 4',
      contextWindow: 200000,
      maxOutputTokens: 32768,
      supportsVision: true,
      supportsTools: true,
      costPer1kInput: 0.015,
      costPer1kOutput: 0.075,
    },
    {
      id: 'claude-3-5-sonnet-20241022',
      name: 'Claude 3.5 Sonnet',
      contextWindow: 200000,
      maxOutputTokens: 8192,
      supportsVision: true,
      supportsTools: true,
      costPer1kInput: 0.003,
      costPer1kOutput: 0.015,
    },
  ];

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: {
      supportsVision: true,
      maxImages: 20,
      maxImageSize: 20 * 1024 * 1024,
      supportedFormats: ['png', 'jpg', 'jpeg', 'gif', 'webp'],
    },
    toolUse: true,
    systemPrompt: true,
  };

  private client: Anthropic;

  constructor(config: ProviderConfig) {
    super(config);
    this.client = new Anthropic({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
      timeout: config.timeout ?? 300000,
    });
  }

  async complete(request: LLMCompletionRequest): Promise<LLMCompletionResponse> {
    return this.withRetry(async () => {
      const model = this.getModel(request.model);
      const { systemPrompt, messages } = this.extractSystemPrompt(request.messages);

      const response = await this.client.messages.create({
        model: model.id,
        max_tokens: request.maxTokens ?? model.maxOutputTokens,
        system: systemPrompt,
        messages: this.convertMessages(messages),
        tools: request.tools ? this.convertTools(request.tools) : undefined,
        stop_sequences: request.stopSequences,
      });

      return this.normalizeResponse(response);
    });
  }

  async *stream(request: LLMCompletionRequest): AsyncIterable<LLMStreamChunk> {
    const model = this.getModel(request.model);
    const { systemPrompt, messages } = this.extractSystemPrompt(request.messages);

    const stream = this.client.messages.stream({
      model: model.id,
      max_tokens: request.maxTokens ?? model.maxOutputTokens,
      system: systemPrompt,
      messages: this.convertMessages(messages),
    });

    for await (const event of stream) {
      yield this.normalizeStreamEvent(event);
    }
  }

  async analyzeImage(image: Buffer, prompt: string): Promise<LLMCompletionResponse> {
    const base64 = image.toString('base64');

    return this.complete({
      model: 'claude-3-5-sonnet-20241022',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', image: { base64, mimeType: 'image/png' } },
            { type: 'text', text: prompt },
          ],
        },
      ],
    });
  }

  async ping(): Promise<boolean> {
    try {
      await this.client.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 10,
        messages: [{ role: 'user', content: 'ping' }],
      });
      return true;
    } catch {
      return false;
    }
  }

  private extractSystemPrompt(messages: LLMMessage[]): {
    systemPrompt: string | undefined;
    messages: LLMMessage[];
  } {
    const systemMessages = messages.filter(m => m.role === 'system');
    const otherMessages = messages.filter(m => m.role !== 'system');

    const systemPrompt = systemMessages
      .map(m => (typeof m.content === 'string' ? m.content : ''))
      .filter(Boolean)
      .join('\n\n');

    return {
      systemPrompt: systemPrompt || undefined,
      messages: otherMessages,
    };
  }

  private convertMessages(messages: LLMMessage[]): Anthropic.MessageParam[] {
    return messages.map(msg => {
      if (typeof msg.content === 'string') {
        return {
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        };
      }

      const content = msg.content.map(block => {
        if (block.type === 'text') {
          return { type: 'text' as const, text: block.text! };
        }
        if (block.type === 'image') {
          return {
            type: 'image' as const,
            source: {
              type: 'base64' as const,
              media_type: block.image!.mimeType as 'image/png',
              data: block.image!.base64,
            },
          };
        }
        if (block.type === 'tool_use') {
          return {
            type: 'tool_use' as const,
            id: block.toolUse!.id,
            name: block.toolUse!.name,
            input: block.toolUse!.input as Record<string, unknown>,
          };
        }
        if (block.type === 'tool_result') {
          return {
            type: 'tool_result' as const,
            tool_use_id: block.toolResult!.toolUseId,
            content: block.toolResult!.content,
            is_error: block.toolResult!.isError,
          };
        }
        return { type: 'text' as const, text: JSON.stringify(block) };
      });

      return {
        role: msg.role as 'user' | 'assistant',
        content,
      };
    });
  }

  private convertTools(tools: ToolDefinition[]): Anthropic.Tool[] {
    return tools.map(tool => ({
      name: tool.name,
      description: tool.description,
      input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
    }));
  }

  private normalizeResponse(response: Anthropic.Message): LLMCompletionResponse {
    const content: ContentBlock[] = response.content.map(block => {
      if (block.type === 'text') {
        return { type: 'text', text: block.text };
      }
      if (block.type === 'tool_use') {
        return {
          type: 'tool_use',
          toolUse: {
            id: block.id,
            name: block.name,
            input: block.input,
          },
        };
      }
      return { type: 'text', text: JSON.stringify(block) };
    });

    return {
      id: response.id,
      content,
      stopReason: response.stop_reason as LLMCompletionResponse['stopReason'],
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
      model: response.model,
    };
  }

  private normalizeStreamEvent(event: Anthropic.MessageStreamEvent): LLMStreamChunk {
    if (event.type === 'content_block_start') {
      return { type: 'content_block_start', index: event.index };
    }
    if (event.type === 'content_block_delta') {
      return {
        type: 'content_block_delta',
        index: event.index,
        delta: {
          type: event.delta.type,
          text: 'text' in event.delta ? event.delta.text : undefined,
        },
      };
    }
    if (event.type === 'content_block_stop') {
      return { type: 'content_block_stop', index: event.index };
    }
    return { type: 'message_stop' };
  }
}
