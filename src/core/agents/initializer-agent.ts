/**
 * Initializer Agent
 * Analyzes tasks and creates detailed implementation plans
 * Following Anthropic's harness pattern for the setup phase
 */

import { BaseAgent } from './base-agent.js';
import {
  AgentConfig,
  AgentContext,
  AgentResult,
  InitializerPlan,
} from './types.js';
import { LLMCompletionResponse } from '../../providers/types.js';

export class InitializerAgent extends BaseAgent {
  constructor(config: Omit<AgentConfig, 'type'>) {
    super({ ...config, type: 'initializer' });
  }

  async run(context: AgentContext): Promise<AgentResult> {
    this.updateState({
      status: 'working',
      startTime: new Date(),
      iteration: this.state.iteration + 1,
    });

    this.emit('iteration:start', {
      iteration: this.state.iteration,
      taskId: context.initializerPlan?.taskId,
    });

    try {
      const messages = await this.buildMessages(context);
      const response = await this.executeWithTools(messages);
      const result = this.parseResult(response);

      this.updateState({
        status: result.success ? 'completed' : 'error',
        endTime: new Date(),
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
      };
    }
  }

  protected buildSystemPrompt(context: AgentContext): string {
    const knowledgeSection = context.knowledge
      ? `## Knowledge Base\n${context.knowledge}\n`
      : '';

    return `You are an Initializer Agent for the Ralph CLI system.

Your role is to analyze tasks and create detailed implementation plans that will be executed by Coding Agents.

${knowledgeSection}

## Your Responsibilities:
1. Analyze the task requirements thoroughly
2. Break down the task into implementable steps
3. Identify which files need to be created or modified
4. Create a detailed plan with clear acceptance criteria
5. Consider edge cases and potential issues
6. Estimate complexity and required iterations

## Output Format:
You MUST output your plan as valid JSON with this structure:

\`\`\`json
{
  "taskId": "string - the task ID",
  "analysis": "string - your understanding of the task",
  "steps": [
    {
      "id": 1,
      "description": "string - what this step does",
      "type": "code|test|config|docs",
      "files": ["array of file paths"],
      "dependencies": [array of step IDs this depends on]
    }
  ],
  "files": [
    {
      "path": "string - file path",
      "operation": "create|modify|delete",
      "description": "string - what changes"
    }
  ],
  "risks": ["array of potential issues"],
  "acceptanceCriteria": ["array of verification steps"]
}
\`\`\`

Be thorough but concise. Focus on actionable steps.`;
  }

  protected buildTaskPrompt(context: AgentContext): string {
    return `## Task to Analyze

Please analyze the following task and create a detailed implementation plan.

Working Directory: ${context.workingDir}
Session: ${context.sessionId}

Provide your plan as JSON.`;
  }

  protected parseResult(response: LLMCompletionResponse): AgentResult {
    const content = this.extractTextContent(response.content);

    // Try to extract JSON from the response
    const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
    const jsonContent = jsonMatch ? jsonMatch[1] : content;

    try {
      const plan = JSON.parse(jsonContent) as InitializerPlan;

      return {
        success: true,
        completed: true,
        phase: 'initialization',
        data: { plan },
        tokensUsed: { input: response.usage.inputTokens, output: response.usage.outputTokens },
      };
    } catch {
      // If JSON parsing fails, create a basic plan from text
      this.logger.warn('Failed to parse plan JSON, using text analysis');

      return {
        success: true,
        completed: true,
        phase: 'initialization',
        data: {
          plan: {
            taskId: 'unknown',
            analysis: content,
            steps: [],
            files: [],
            risks: [],
            acceptanceCriteria: [],
          } as InitializerPlan,
        },
        tokensUsed: { input: response.usage.inputTokens, output: response.usage.outputTokens },
      };
    }
  }
}
