/**
 * Tool System Types
 * Interfaces for the tool registry and tool implementations
 */

export interface ToolInputSchema {
  type: 'object';
  properties: Record<string, {
    type: string;
    description: string;
    enum?: string[];
    items?: { type: string };
    default?: unknown;
  }>;
  required?: string[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: ToolInputSchema;
}

export interface ToolResult {
  success: boolean;
  output: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface Tool {
  readonly definition: ToolDefinition;
  execute(input: unknown): Promise<string>;
}

export interface ToolContext {
  workingDir: string;
  sessionId?: string;
  agentId?: string;
}
