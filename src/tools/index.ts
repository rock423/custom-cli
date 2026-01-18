/**
 * Tool Registry
 * Central registry for all available tools
 */

import { Tool, ToolDefinition, ToolContext } from './types.js';
import { FileSearchTool } from './builtin/file-search.js';
import { FileReadTool } from './builtin/file-read.js';
import { FileWriteTool } from './builtin/file-write.js';
import { FileEditTool } from './builtin/file-edit.js';
import { CodeSearchTool } from './builtin/code-search.js';
import { ShellTool } from './builtin/shell.js';
import { GitTool } from './builtin/git.js';

export class ToolRegistry {
  private tools: Map<string, Tool> = new Map();
  private lazyInitializers: Map<string, () => Promise<void>> = new Map();
  private context: ToolContext;

  constructor(context?: Partial<ToolContext>) {
    this.context = {
      workingDir: context?.workingDir ?? process.cwd(),
      sessionId: context?.sessionId,
      agentId: context?.agentId,
    };

    // Register built-in tools
    this.registerBuiltins();
  }

  private registerBuiltins(): void {
    this.register(new FileSearchTool(this.context));
    this.register(new FileReadTool(this.context));
    this.register(new FileWriteTool(this.context));
    this.register(new FileEditTool(this.context));
    this.register(new CodeSearchTool(this.context));
    this.register(new ShellTool(this.context));
    this.register(new GitTool(this.context));
  }

  register(tool: Tool): void {
    this.tools.set(tool.definition.name, tool);
  }

  unregister(name: string): void {
    this.tools.delete(name);
    this.lazyInitializers.delete(name);
  }

  get(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  getAll(): Tool[] {
    return Array.from(this.tools.values());
  }

  getNames(): string[] {
    return Array.from(this.tools.keys());
  }

  getDefinitions(): ToolDefinition[] {
    return this.getAll().map(t => t.definition);
  }

  async execute(name: string, input: unknown): Promise<string> {
    const tool = this.get(name);
    if (!tool) {
      throw new Error(`Unknown tool: ${name}. Available: ${this.getNames().join(', ')}`);
    }

    // Run lazy initializer if exists
    const initializer = this.lazyInitializers.get(name);
    if (initializer) {
      await initializer();
      this.lazyInitializers.delete(name);
    }

    return tool.execute(input);
  }

  setLazyInitializer(name: string, initializer: () => Promise<void>): void {
    if (!this.has(name)) {
      throw new Error(`Cannot set initializer for unknown tool: ${name}`);
    }
    this.lazyInitializers.set(name, initializer);
  }

  updateContext(context: Partial<ToolContext>): void {
    this.context = { ...this.context, ...context };
    // Re-register built-in tools with new context
    this.tools.clear();
    this.registerBuiltins();
  }
}

// Create default registry
let defaultRegistry: ToolRegistry | null = null;

export function getDefaultRegistry(): ToolRegistry {
  if (!defaultRegistry) {
    defaultRegistry = new ToolRegistry();
  }
  return defaultRegistry;
}

export function setDefaultRegistry(registry: ToolRegistry): void {
  defaultRegistry = registry;
}

export * from './types.js';
export { BaseTool } from './base-tool.js';
export { FileSearchTool } from './builtin/file-search.js';
export { FileReadTool } from './builtin/file-read.js';
export { FileWriteTool } from './builtin/file-write.js';
export { FileEditTool } from './builtin/file-edit.js';
export { CodeSearchTool } from './builtin/code-search.js';
export { ShellTool } from './builtin/shell.js';
export { GitTool } from './builtin/git.js';
