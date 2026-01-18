/**
 * Vision Agent
 * Analyzes screenshots to verify UI implementation
 */

import { BaseAgent } from './base-agent.js';
import {
  AgentConfig,
  AgentContext,
  AgentResult,
} from './types.js';
import { LLMCompletionResponse, LLMMessage } from '../../providers/types.js';

export interface VisionAnalysis {
  layoutScore: number;
  stylingScore: number;
  functionalityScore: number;
  overallScore: number;
  issues: string[];
  suggestions: string[];
}

export class VisionAgent extends BaseAgent {
  private screenshotBuffer?: Buffer;

  constructor(config: Omit<AgentConfig, 'type'>) {
    super({ ...config, type: 'vision' });
  }

  setScreenshot(buffer: Buffer): void {
    this.screenshotBuffer = buffer;
  }

  async run(context: AgentContext): Promise<AgentResult> {
    if (!this.screenshotBuffer) {
      return {
        success: false,
        completed: false,
        errors: ['No screenshot provided'],
      };
    }

    this.updateState({
      status: 'working',
      startTime: new Date(),
      iteration: this.state.iteration + 1,
    });

    try {
      const messages = await this.buildMessagesWithImage(context);
      const response = await this.config.provider.complete({
        messages,
        model: this.config.model,
        temperature: 0.3, // Lower temperature for more consistent analysis
      });

      const result = this.parseResult(response);

      this.updateState({
        status: 'completed',
        endTime: new Date(),
      });

      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.emit('error', err);

      this.updateState({
        status: 'error',
        endTime: new Date(),
        lastError: err.message,
      });

      return {
        success: false,
        completed: false,
        errors: [err.message],
      };
    }
  }

  private async buildMessagesWithImage(context: AgentContext): Promise<LLMMessage[]> {
    const systemPrompt = this.buildSystemPrompt(context);
    const taskPrompt = this.buildTaskPrompt(context);

    return [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          {
            type: 'image',
            image: {
              base64: this.screenshotBuffer!.toString('base64'),
              mimeType: 'image/png',
            },
          },
          { type: 'text', text: taskPrompt },
        ],
      },
    ];
  }

  protected buildSystemPrompt(_context: AgentContext): string {
    return `You are a Vision Agent for the Ralph CLI system.

Your role is to analyze UI screenshots and verify that the implementation matches the requirements.

## Evaluation Criteria:

1. **Layout Score (0-100)**: Assess the overall layout
   - Component positioning
   - Spacing and alignment
   - Responsive design indicators
   - Visual hierarchy

2. **Styling Score (0-100)**: Evaluate visual design
   - Color scheme consistency
   - Typography
   - Visual polish
   - Accessibility considerations

3. **Functionality Score (0-100)**: Check UI elements
   - All required elements present
   - Interactive elements visible
   - State indicators (loading, error, etc.)
   - Navigation clarity

## Output Format:
Respond with valid JSON:

\`\`\`json
{
  "layoutScore": number,
  "stylingScore": number,
  "functionalityScore": number,
  "overallScore": number,
  "issues": ["array of problems found"],
  "suggestions": ["array of improvements"]
}
\`\`\``;
  }

  protected buildTaskPrompt(context: AgentContext): string {
    return `Please analyze this screenshot of the application.

Session: ${context.sessionId}

Evaluate the UI according to the criteria and provide scores and feedback.`;
  }

  protected parseResult(response: LLMCompletionResponse): AgentResult {
    const content = this.extractTextContent(response.content);

    // Extract JSON from response
    const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
    const jsonContent = jsonMatch ? jsonMatch[1] : content;

    try {
      const analysis = JSON.parse(jsonContent) as VisionAnalysis;

      // Calculate overall if not provided
      if (!analysis.overallScore) {
        analysis.overallScore = Math.round(
          (analysis.layoutScore + analysis.stylingScore + analysis.functionalityScore) / 3
        );
      }

      return {
        success: true,
        completed: true,
        phase: 'vision',
        data: { analysis },
        tokensUsed: { input: response.usage.inputTokens, output: response.usage.outputTokens },
      };
    } catch {
      this.logger.warn('Failed to parse vision analysis JSON');

      return {
        success: true,
        completed: true,
        phase: 'vision',
        data: {
          analysis: {
            layoutScore: 0,
            stylingScore: 0,
            functionalityScore: 0,
            overallScore: 0,
            issues: ['Failed to parse analysis'],
            suggestions: [],
          } as VisionAnalysis,
          rawResponse: content,
        },
        tokensUsed: { input: response.usage.inputTokens, output: response.usage.outputTokens },
      };
    }
  }
}
