/**
 * Coding Agent
 * Implements features using tools, following the implementation plan
 * Following Anthropic's harness pattern for incremental work
 */

import { BaseAgent } from './base-agent.js';
import {
  AgentConfig,
  AgentContext,
  AgentResult,
  InitializerPlan,
} from './types.js';
import { LLMCompletionResponse } from '../../providers/types.js';

const COMPLETION_MARKER = '<task>COMPLETE</task>';

export class CodingAgent extends BaseAgent {
  private filesModified: Set<string> = new Set();

  constructor(config: Omit<AgentConfig, 'type'>) {
    super({ ...config, type: 'coding' });
  }

  async run(context: AgentContext): Promise<AgentResult> {
    this.updateState({
      status: 'working',
      startTime: new Date(),
      currentTask: context.initializerPlan?.taskId,
      iteration: this.state.iteration + 1,
    });

    this.emit('iteration:start', {
      iteration: this.state.iteration,
      taskId: context.initializerPlan?.taskId,
    });

    try {
      const messages = await this.buildMessages(context);

      // Add plan context if available
      if (context.initializerPlan) {
        messages.push({
          role: 'user',
          content: this.formatPlanContext(context.initializerPlan),
        });
      }

      // Add previous result context if continuing
      if (context.previousResult) {
        messages.push({
          role: 'user',
          content: this.formatPreviousContext(context.previousResult),
        });
      }

      const response = await this.executeWithTools(messages);
      const result = this.parseResult(response);

      // Track modified files
      if (result.filesModified) {
        result.filesModified.forEach(f => this.filesModified.add(f));
      }
      result.filesModified = Array.from(this.filesModified);

      this.updateState({
        status: result.completed ? 'completed' : 'idle',
        endTime: result.completed ? new Date() : undefined,
        consecutiveFailures: result.success ? 0 : this.state.consecutiveFailures + 1,
      });

      this.emit('iteration:end', { iteration: this.state.iteration, result });
      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.emit('error', err);

      this.updateState({
        status: 'error',
        endTime: new Date(),
        consecutiveFailures: this.state.consecutiveFailures + 1,
        lastError: err.message,
      });

      return {
        success: false,
        completed: false,
        errors: [err.message],
        filesModified: Array.from(this.filesModified),
      };
    }
  }

  protected buildSystemPrompt(context: AgentContext): string {
    const knowledgeSection = context.knowledge
      ? `## Knowledge Base\n${context.knowledge}\n`
      : '';

    return `You are a Coding Agent for the Ralph CLI system.

Your role is to implement features by writing code, creating files, and executing necessary commands.

${knowledgeSection}

## Available Tools:
- file_read: Read file contents
- file_write: Create or modify files
- file_edit: Edit specific parts of files
- file_search: Search for files by pattern
- code_search: Search for patterns in code
- shell: Execute shell commands
- git: Git operations

## Guidelines:
1. Follow the implementation plan provided
2. Write clean, typed TypeScript code
3. Follow existing code patterns in the project
4. Add appropriate comments for complex logic
5. Commit changes frequently with descriptive messages
6. Run quality checks (typecheck, lint) after changes

## Important:
- Work incrementally - complete one step at a time
- Verify each step before moving to the next
- If you encounter errors, try to fix them
- Don't skip steps or take shortcuts

## Completion:
When ALL acceptance criteria are met and the task is fully complete, output exactly:
${COMPLETION_MARKER}

Only use this marker when you are certain the task is done.`;
  }

  protected buildTaskPrompt(context: AgentContext): string {
    return `## Implementation Session

Working Directory: ${context.workingDir}
Session: ${context.sessionId}

Please implement the task following the plan. Use the available tools to create/modify files and run necessary commands.

Start by reading any relevant existing files to understand the current state.`;
  }

  private formatPlanContext(plan: InitializerPlan): string {
    return `## Implementation Plan

**Task ID**: ${plan.taskId}

**Analysis**: ${plan.analysis}

**Steps**:
${plan.steps.map(s => `${s.id}. ${s.description} (${s.type})`).join('\n')}

**Files to modify**:
${plan.files.map(f => `- ${f.path}: ${f.operation} - ${f.description}`).join('\n')}

**Acceptance Criteria**:
${plan.acceptanceCriteria.map(c => `- ${c}`).join('\n')}

**Risks to watch for**:
${plan.risks.map(r => `- ${r}`).join('\n')}`;
  }

  private formatPreviousContext(result: AgentResult): string {
    let context = '## Previous Iteration Result\n\n';

    if (result.success) {
      context += 'The previous iteration was successful.\n';
    } else {
      context += 'The previous iteration encountered issues:\n';
      if (result.errors) {
        context += result.errors.map(e => `- ${e}`).join('\n') + '\n';
      }
    }

    if (result.filesModified?.length) {
      context += `\nFiles modified so far:\n${result.filesModified.map(f => `- ${f}`).join('\n')}`;
    }

    context += '\n\nPlease continue from where the previous iteration left off.';
    return context;
  }

  protected parseResult(response: LLMCompletionResponse): AgentResult {
    const content = this.extractTextContent(response.content);
    const completed = content.includes(COMPLETION_MARKER);

    // Extract any file paths mentioned in tool results
    const filesModified: string[] = [];
    for (const block of response.content) {
      if (block.type === 'tool_use' && block.toolUse) {
        const input = block.toolUse.input as Record<string, unknown>;
        if (input.path && typeof input.path === 'string') {
          filesModified.push(input.path);
        }
      }
    }

    return {
      success: true,
      completed,
      phase: 'coding',
      data: { response: content },
      filesModified: [...new Set(filesModified)],
      tokensUsed: { input: response.usage.inputTokens, output: response.usage.outputTokens },
    };
  }

  resetFilesModified(): void {
    this.filesModified.clear();
  }
}
