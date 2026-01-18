/**
 * Core LLM Provider Types
 * Unified interface for all LLM providers (GLM, Claude, etc.)
 */

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ContentBlock[];
}

export interface ContentBlock {
  type: 'text' | 'image' | 'tool_use' | 'tool_result';
  text?: string;
  image?: { base64: string; mimeType: string };
  toolUse?: { id: string; name: string; input: unknown };
  toolResult?: { toolUseId: string; content: string; isError?: boolean };
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface LLMCompletionRequest {
  messages: LLMMessage[];
  model?: string;
  maxTokens?: number;
  temperature?: number;
  tools?: ToolDefinition[];
  stream?: boolean;
  stopSequences?: string[];
}

export interface LLMCompletionResponse {
  id: string;
  content: ContentBlock[];
  stopReason: 'end_turn' | 'max_tokens' | 'tool_use' | 'stop_sequence';
  usage: { inputTokens: number; outputTokens: number };
  model: string;
}

export interface LLMStreamChunk {
  type: 'content_block_start' | 'content_block_delta' | 'content_block_stop' | 'message_stop';
  index?: number;
  delta?: { type: string; text?: string };
}

export interface VisionCapability {
  supportsVision: boolean;
  maxImages: number;
  maxImageSize: number;
  supportedFormats: string[];
}

export interface ProviderCapabilities {
  streaming: boolean;
  vision: VisionCapability;
  toolUse: boolean;
  systemPrompt: boolean;
}

export interface ModelConfig {
  id: string;
  name: string;
  contextWindow: number;
  maxOutputTokens: number;
  supportsVision: boolean;
  supportsTools: boolean;
  costPer1kInput: number;
  costPer1kOutput: number;
}

export interface ProviderConfig {
  apiKey: string;
  baseUrl?: string;
  timeout?: number;
  maxRetries?: number;
}

export interface LLMProvider {
  readonly name: string;
  readonly models: ModelConfig[];
  readonly capabilities: ProviderCapabilities;

  complete(request: LLMCompletionRequest): Promise<LLMCompletionResponse>;
  stream(request: LLMCompletionRequest): AsyncIterable<LLMStreamChunk>;
  analyzeImage?(image: Buffer, prompt: string): Promise<LLMCompletionResponse>;
  ping(): Promise<boolean>;
  getModel(modelId?: string): ModelConfig;
}

export type ProviderType = 'glm' | 'claude';
