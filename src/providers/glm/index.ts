/**
 * GLM Provider
 * Provider implementation for BigModel GLM API (glm-4.7, glm-4.6v)
 */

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
import { GLMClient, GLMMessage as GLMApiMessage, GLMTool, GLMResponse, GLMStreamChunk as GLMApiChunk } from './client.js';

export class GLMProvider extends BaseProvider {
  readonly name = 'glm';

  readonly models: ModelConfig[] = [
    {
      id: 'glm-4.7',
      name: 'GLM 4.7',
      contextWindow: 128000,
      maxOutputTokens: 8192,
      supportsVision: false,
      supportsTools: true,
      costPer1kInput: 0.001,
      costPer1kOutput: 0.002,
    },
    {
      id: 'glm-4.6v',
      name: 'GLM 4.6 Vision',
      contextWindow: 128000,
      maxOutputTokens: 4096,
      supportsVision: true,
      supportsTools: false,
      costPer1kInput: 0.002,
      costPer1kOutput: 0.003,
    },
    {
      id: 'glm-4-flash',
      name: 'GLM 4 Flash',
      contextWindow: 128000,
      maxOutputTokens: 4096,
      supportsVision: false,
      supportsTools: true,
      costPer1kInput: 0.0001,
      costPer1kOutput: 0.0001,
    },
  ];

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: {
      supportsVision: true,
      maxImages: 5,
      maxImageSize: 20 * 1024 * 1024,
      supportedFormats: ['png', 'jpg', 'jpeg', 'gif', 'webp'],
    },
    toolUse: true,
    systemPrompt: true,
  };

  private client: GLMClient;

  constructor(config: ProviderConfig) {
    super(config);
    this.client = new GLMClient({
      apiKey: config.apiKey,
      baseUrl: config.baseUrl ?? 'https://open.bigmodel.cn/api/paas/v4',
      timeout: config.timeout ?? 300000,
    });
  }

  async complete(request: LLMCompletionRequest): Promise<LLMCompletionResponse> {
    return this.withRetry(async () => {
      const model = this.getModel(request.model);
      const messages = this.convertMessages(request.messages);

      const response = await this.client.createCompletion({
        model: model.id,
        messages,
        max_tokens: request.maxTokens ?? model.maxOutputTokens,
        temperature: request.temperature ?? 0.7,
        tools: request.tools ? this.convertTools(request.tools) : undefined,
        stop: request.stopSequences,
      });

      return this.normalizeResponse(response);
    });
  }

  async *stream(request: LLMCompletionRequest): AsyncIterable<LLMStreamChunk> {
    const model = this.getModel(request.model);
    const messages = this.convertMessages(request.messages);

    const stream = this.client.createStreamingCompletion({
      model: model.id,
      messages,
      max_tokens: request.maxTokens ?? model.maxOutputTokens,
      temperature: request.temperature ?? 0.7,
    });

    for await (const chunk of stream) {
      yield this.normalizeStreamChunk(chunk);
    }
  }

  async analyzeImage(image: Buffer, prompt: string): Promise<LLMCompletionResponse> {
    const base64 = image.toString('base64');
    const mimeType = 'image/png';

    return this.complete({
      model: 'glm-4.6v',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image', image: { base64, mimeType } },
          ],
        },
      ],
    });
  }

  async ping(): Promise<boolean> {
    try {
      await this.client.listModels();
      return true;
    } catch {
      return false;
    }
  }

  private convertMessages(messages: LLMMessage[]): GLMApiMessage[] {
    return messages.map(msg => {
      if (typeof msg.content === 'string') {
        return { role: msg.role, content: msg.content };
      }

      const content = msg.content.map(block => {
        if (block.type === 'text') {
          return { type: 'text' as const, text: block.text! };
        }
        if (block.type === 'image') {
          return {
            type: 'image_url' as const,
            image_url: {
              url: `data:${block.image!.mimeType};base64,${block.image!.base64}`,
            },
          };
        }
        return { type: 'text' as const, text: JSON.stringify(block) };
      });

      return { role: msg.role, content };
    });
  }

  private convertTools(tools: ToolDefinition[]): GLMTool[] {
    return tools.map(tool => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema,
      },
    }));
  }

  private normalizeResponse(response: GLMResponse): LLMCompletionResponse {
    const choice = response.choices[0];
    const content: ContentBlock[] = [];

    if (choice.message.content) {
      content.push({ type: 'text', text: choice.message.content });
    }

    if (choice.message.tool_calls) {
      for (const toolCall of choice.message.tool_calls) {
        content.push({
          type: 'tool_use',
          toolUse: {
            id: toolCall.id,
            name: toolCall.function.name,
            input: JSON.parse(toolCall.function.arguments),
          },
        });
      }
    }

    return {
      id: response.id,
      content,
      stopReason: this.mapStopReason(choice.finish_reason),
      usage: {
        inputTokens: response.usage.prompt_tokens,
        outputTokens: response.usage.completion_tokens,
      },
      model: response.model,
    };
  }

  private normalizeStreamChunk(chunk: GLMApiChunk): LLMStreamChunk {
    const choice = chunk.choices[0];

    if (choice.finish_reason) {
      return { type: 'message_stop' };
    }

    return {
      type: 'content_block_delta',
      delta: {
        type: 'text_delta',
        text: choice.delta.content ?? '',
      },
    };
  }

  private mapStopReason(reason: string): LLMCompletionResponse['stopReason'] {
    const mapping: Record<string, LLMCompletionResponse['stopReason']> = {
      stop: 'end_turn',
      length: 'max_tokens',
      tool_calls: 'tool_use',
    };
    return mapping[reason] ?? 'end_turn';
  }
}
