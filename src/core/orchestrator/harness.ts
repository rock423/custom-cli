/**
 * Harness Controller
 * Implements Anthropic's harness pattern for long-running agent tasks
 */

import { InitializerAgent, CodingAgent, VisionAgent, VisionAnalysis } from '../agents/index.js';
import { AgentContext, AgentResult, InitializerPlan } from '../agents/types.js';
import { UserStory } from '../../prd/types.js';
import { createLogger, Logger } from '../../utils/logger.js';
import { TypedEventEmitter } from '../../utils/events.js';

export interface HarnessConfig {
  maxIterations: number;
  enableVision: boolean;
  visionInterval: number;
  passThreshold: number;
}

export interface HarnessResult {
  taskId: string;
  completed: boolean;
  success: boolean;
  iterations: number;
  plan?: InitializerPlan;
  visionAnalysis?: VisionAnalysis;
  filesModified: string[];
  errors: string[];
}

export type HarnessEvents = {
  'phase:init': { taskId: string };
  'phase:code': { taskId: string; iteration: number };
  'phase:vision': { taskId: string; score: number };
  'iteration': { taskId: string; iteration: number; completed: boolean };
  'complete': HarnessResult;
  'error': { taskId: string; error: Error };
  [key: string]: unknown;
}

export class HarnessController extends TypedEventEmitter<HarnessEvents> {
  private initAgent: InitializerAgent;
  private codingAgent: CodingAgent;
  private visionAgent?: VisionAgent;
  private config: HarnessConfig;
  private logger: Logger;

  constructor(
    initAgent: InitializerAgent,
    codingAgent: CodingAgent,
    visionAgent: VisionAgent | undefined,
    config: HarnessConfig
  ) {
    super();
    this.initAgent = initAgent;
    this.codingAgent = codingAgent;
    this.visionAgent = visionAgent;
    this.config = config;
    this.logger = createLogger('harness');
  }

  async run(task: UserStory, baseContext: Omit<AgentContext, 'initializerPlan'>): Promise<HarnessResult> {
    const result: HarnessResult = {
      taskId: task.id,
      completed: false,
      success: false,
      iterations: 0,
      filesModified: [],
      errors: [],
    };

    try {
      // Phase 1: Initialization
      this.emit('phase:init', { taskId: task.id });
      this.logger.info(`Starting initialization for task ${task.id}`);

      const initContext: AgentContext = {
        ...baseContext,
      };

      const initResult = await this.initAgent.run(initContext);

      if (!initResult.success) {
        result.errors.push(...(initResult.errors ?? ['Initialization failed']));
        return result;
      }

      const plan = initResult.data?.plan as InitializerPlan | undefined;
      result.plan = plan;

      this.logger.info(`Initialization complete: ${plan?.steps.length ?? 0} steps planned`);

      // Phase 2: Implementation (iterative)
      this.codingAgent.resetFilesModified();
      let iteration = 0;
      let completed = false;
      let previousResult: AgentResult | undefined;

      while (iteration < this.config.maxIterations && !completed) {
        iteration++;
        result.iterations = iteration;

        this.emit('phase:code', { taskId: task.id, iteration });
        this.logger.info(`Iteration ${iteration}/${this.config.maxIterations}`);

        const codeContext: AgentContext = {
          ...baseContext,
          initializerPlan: plan,
          previousResult,
        };

        const codeResult = await this.codingAgent.run(codeContext);
        previousResult = codeResult;

        if (codeResult.filesModified) {
          result.filesModified = codeResult.filesModified;
        }

        if (codeResult.completed) {
          completed = true;
          this.logger.info('Task marked as complete by coding agent');
          break;
        }

        // Check for consecutive failures
        const state = this.codingAgent.getState();
        if (state.consecutiveFailures >= 3) {
          result.errors.push('Too many consecutive failures');
          this.logger.warn('Stopping due to consecutive failures');
          break;
        }

        // Vision check at intervals
        if (this.config.enableVision && this.visionAgent && iteration % this.config.visionInterval === 0) {
          const visionResult = await this.runVisionCheck(task.id, baseContext);
          if (visionResult) {
            result.visionAnalysis = visionResult;
            this.emit('phase:vision', { taskId: task.id, score: visionResult.overallScore });

            if (visionResult.overallScore < this.config.passThreshold) {
              this.logger.warn(`Vision quality gate failed: ${visionResult.overallScore}%`);
            }
          }
        }

        this.emit('iteration', { taskId: task.id, iteration, completed: false });
      }

      result.completed = completed;
      result.success = completed;

      this.emit('iteration', { taskId: task.id, iteration, completed });
      this.emit('complete', result);

      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      result.errors.push(err.message);
      this.emit('error', { taskId: task.id, error: err });
      return result;
    }
  }

  private async runVisionCheck(
    _taskId: string,
    context: Omit<AgentContext, 'initializerPlan'>
  ): Promise<VisionAnalysis | undefined> {
    if (!this.visionAgent) return undefined;

    try {
      // Note: In real implementation, this would capture a screenshot
      // For now, we'll skip if no screenshot is set
      const result = await this.visionAgent.run(context as AgentContext);

      if (result.success && result.data?.analysis) {
        return result.data.analysis as VisionAnalysis;
      }
    } catch (error) {
      this.logger.warn(`Vision check failed: ${error}`);
    }

    return undefined;
  }
}
