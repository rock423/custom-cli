/**
 * Base Agent Implementation
 * Abstract class for all agent types
 */

import {
  AgentConfig,
  AgentState,
  AgentContext,
  AgentResult,
} from './types.js';
import {
  LLMMessage,
  LLMCompletionResponse,
  ContentBlock,
  ToolDefinition,
} from '../../providers/types.js';
import { createLogger, Logger } from '../../utils/logger.js';
import { TypedEventEmitter } from '../../utils/events.js';

export type AgentEvents = {
  'state:change': AgentState;
  'iteration:start': { iteration: number; taskId?: string };
  'iteration:end': { iteration: number; result: AgentResult };
  'tool:call': { name: string; input: unknown };
  'tool:result': { name: string; output: string };
  'error': Error;
  [key: string]: unknown;
}

export abstract class BaseAgent extends TypedEventEmitter<AgentEvents> {
  protected config: AgentConfig;
  protected state: AgentState;
  protected logger: Logger;

  constructor(config: AgentConfig) {
    super();
    this.config = config;
    this.logger = createLogger(`agent:${config.id}`);
    this.state = this.initializeState();
  }

  private initializeState(): AgentState {
    return {
      id: this.config.id,
      type: this.config.type,
      status: 'idle',
      iteration: 0,
      consecutiveFailures: 0,
    };
  }

  abstract run(context: AgentContext): Promise<AgentResult>;

  protected abstract buildSystemPrompt(context: AgentContext): string;
  protected abstract buildTaskPrompt(context: AgentContext): string;
  protected abstract parseResult(response: LLMCompletionResponse): AgentResult;

  getState(): AgentState {
    return { ...this.state };
  }

  getId(): string {
    return this.config.id;
  }

  getType(): string {
    return this.config.type;
  }

  protected updateState(updates: Partial<AgentState>): void {
    this.state = { ...this.state, ...updates };
    this.emit('state:change', this.state);
  }

  protected async buildMessages(context: AgentContext): Promise<LLMMessage[]> {
    const systemPrompt = this.buildSystemPrompt(context);
    const taskPrompt = this.buildTaskPrompt(context);

    const messages: LLMMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: taskPrompt },
    ];

    return messages;
  }

  protected getToolDefinitions(): ToolDefinition[] {
    return this.config.tools.map(tool => ({
      name: tool.definition.name,
      description: tool.definition.description,
      inputSchema: tool.definition.inputSchema,
    }));
  }

  protected async executeWithTools(
    messages: LLMMessage[],
    maxToolCalls = 50
  ): Promise<LLMCompletionResponse> {
    const toolDefs = this.getToolDefinitions();
    let response = await this.config.provider.complete({
      messages,
      tools: toolDefs.length > 0 ? toolDefs : undefined,
      model: this.config.model,
      temperature: this.config.temperature ?? 0.7,
    });

    let toolCallCount = 0;

    while (response.stopReason === 'tool_use' && toolCallCount < maxToolCalls) {
      toolCallCount++;
      const toolResults = await this.executeToolCalls(response.content);

      messages.push(
        { role: 'assistant', content: response.content },
        { role: 'user', content: toolResults }
      );

      response = await this.config.provider.complete({
        messages,
        tools: toolDefs,
        model: this.config.model,
        temperature: this.config.temperature ?? 0.7,
      });
    }

    return response;
  }

  private async executeToolCalls(content: ContentBlock[]): Promise<ContentBlock[]> {
    const results: ContentBlock[] = [];

    for (const block of content) {
      if (block.type !== 'tool_use' || !block.toolUse) continue;

      const { id, name, input } = block.toolUse;
      this.emit('tool:call', { name, input });

      const tool = this.config.tools.find(t => t.definition.name === name);

      if (!tool) {
        const errorMsg = `Unknown tool: ${name}`;
        this.logger.warn(errorMsg);
        results.push({
          type: 'tool_result',
          toolResult: { toolUseId: id, content: `Error: ${errorMsg}`, isError: true },
        });
        continue;
      }

      try {
        const output = await tool.execute(input);
        this.emit('tool:result', { name, output });
        results.push({
          type: 'tool_result',
          toolResult: { toolUseId: id, content: output },
        });
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        this.logger.error(`Tool ${name} failed: ${errorMsg}`);
        results.push({
          type: 'tool_result',
          toolResult: { toolUseId: id, content: `Error: ${errorMsg}`, isError: true },
        });
      }
    }

    return results;
  }

  protected extractTextContent(content: ContentBlock[]): string {
    return content
      .filter(block => block.type === 'text')
      .map(block => block.text ?? '')
      .join('\n');
  }

  async pause(): Promise<void> {
    this.updateState({ status: 'paused' });
    this.logger.info('Agent paused');
  }

  async resume(): Promise<void> {
    if (this.state.status === 'paused') {
      this.updateState({ status: 'idle' });
      this.logger.info('Agent resumed');
    }
  }

  async stop(): Promise<void> {
    this.updateState({ status: 'idle', endTime: new Date() });
    this.logger.info('Agent stopped');
  }
}
