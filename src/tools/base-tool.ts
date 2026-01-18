/**
 * Base Tool Implementation
 * Abstract class for all tools to extend
 */

import { Tool, ToolDefinition, ToolContext } from './types.js';

export abstract class BaseTool implements Tool {
  abstract readonly definition: ToolDefinition;
  protected context: ToolContext;

  constructor(context?: Partial<ToolContext>) {
    this.context = {
      workingDir: context?.workingDir ?? process.cwd(),
      sessionId: context?.sessionId,
      agentId: context?.agentId,
    };
  }

  abstract execute(input: unknown): Promise<string>;

  protected validateInput(input: unknown): void {
    const schema = this.definition.inputSchema;

    if (typeof input !== 'object' || input === null) {
      throw new Error('Input must be an object');
    }

    for (const required of schema.required ?? []) {
      if (!(required in input)) {
        throw new Error(`Missing required parameter: ${required}`);
      }
    }
  }

  protected formatError(error: unknown): string {
    if (error instanceof Error) {
      return `Error: ${error.message}`;
    }
    return `Error: ${String(error)}`;
  }

  protected resolvePath(inputPath: string): string {
    if (inputPath.startsWith('/')) {
      return inputPath;
    }
    return `${this.context.workingDir}/${inputPath}`;
  }
}
