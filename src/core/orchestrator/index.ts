/**
 * Orchestrator
 * Main orchestration engine for managing agents and tasks
 */

import {
  OrchestratorConfig,
  OrchestratorState,
  OrchestratorEvents,
  ProgressInfo,
} from './types.js';
import { AgentPool } from './agent-pool.js';
import { HarnessController, HarnessConfig } from './harness.js';
import { createProvider, LLMProvider } from '../../providers/index.js';
import { ToolRegistry } from '../../tools/index.js';
import { PRDManager } from '../../prd/index.js';
import { UserStory } from '../../prd/types.js';
import { SessionManager } from '../../session/index.js';
import { LearningEngine } from '../../learning/index.js';
import { createLogger, Logger } from '../../utils/logger.js';
import { TypedEventEmitter } from '../../utils/events.js';

export class Orchestrator extends TypedEventEmitter<OrchestratorEvents> {
  private config: OrchestratorConfig;
  private provider: LLMProvider;
  private toolRegistry: ToolRegistry;
  private agentPool: AgentPool;
  private prdManager: PRDManager;
  private sessionManager: SessionManager;
  private learningEngine: LearningEngine;
  private state: OrchestratorState;
  private logger: Logger;
  private shouldStop = false;

  constructor(config: OrchestratorConfig) {
    super();
    this.config = config;
    this.logger = createLogger('orchestrator');

    // Initialize provider
    this.provider = createProvider(config.provider, {
      apiKey: process.env[`${config.provider.toUpperCase()}_API_KEY`] ?? '',
      baseUrl: process.env[`${config.provider.toUpperCase()}_API_URL`],
    });

    // Initialize tool registry
    this.toolRegistry = new ToolRegistry({
      workingDir: config.workingDir,
    });

    // Initialize agent pool
    this.agentPool = new AgentPool({
      maxAgents: config.maxAgents,
      provider: this.provider,
      tools: this.toolRegistry.getAll(),
      model: config.model,
    });

    // Initialize managers
    this.prdManager = new PRDManager(config.prdPath);
    this.sessionManager = new SessionManager({
      sessionDir: `${config.workingDir}/.ralph/sessions`,
    });
    this.learningEngine = new LearningEngine({
      agentsMdPath: config.agentsMdPath ?? `${config.workingDir}/AGENTS.md`,
      progressFilePath: `${config.workingDir}/progress.txt`,
    });

    // Initialize state
    this.state = this.initializeState();
  }

  private initializeState(): OrchestratorState {
    return {
      status: 'idle',
      sessionId: `ralph-${Date.now()}`,
      startTime: new Date(),
      progress: { completed: 0, total: 0, percentage: 0 },
      agents: [],
      currentIteration: 0,
      errors: [],
    };
  }

  async start(): Promise<void> {
    if (this.state.status === 'running') {
      throw new Error('Orchestrator is already running');
    }

    this.shouldStop = false;
    this.updateState({ status: 'running', startTime: new Date() });
    this.emit('start', this.state);

    try {
      // Create session
      await this.sessionManager.createSession(this.state.sessionId);

      // Load PRD and get incomplete tasks
      await this.prdManager.load();
      const tasks = await this.prdManager.getIncompleteTasks();

      this.updateState({
        progress: {
          completed: 0,
          total: tasks.length,
          percentage: 0,
        },
      });

      this.logger.info(`Starting with ${tasks.length} tasks`);

      // Create agents
      const initAgent = this.agentPool.createAgent('initializer');
      const codingAgent = this.agentPool.createAgent('coding');
      const visionAgent = this.config.enableVision
        ? this.agentPool.createAgent('vision')
        : undefined;

      // Process tasks
      await this.processTasksSequentially(tasks, initAgent, codingAgent, visionAgent);

      this.updateState({ status: 'completed' });
      this.emit('complete', this.state);
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Orchestrator error: ${err.message}`);
      this.updateState({
        status: 'error',
        errors: [...this.state.errors, err.message],
      });
      this.emit('error', err);
    }
  }

  private async processTasksSequentially(
    tasks: UserStory[],
    initAgent: ReturnType<typeof this.agentPool.createAgent>,
    codingAgent: ReturnType<typeof this.agentPool.createAgent>,
    visionAgent: ReturnType<typeof this.agentPool.createAgent> | undefined
  ): Promise<void> {
    const harnessConfig: HarnessConfig = {
      maxIterations: this.config.maxIterationsPerTask,
      enableVision: this.config.enableVision,
      visionInterval: this.config.visionInterval,
      passThreshold: 70,
    };

    for (const task of tasks) {
      if (this.shouldStop || this.state.status !== 'running') {
        this.logger.info('Stopping task processing');
        break;
      }

      this.updateState({
        progress: {
          ...this.state.progress,
          currentTaskId: task.id,
        },
      });

      this.emit('task:start', { taskId: task.id, agentId: codingAgent.getId() });
      this.logger.info(`Starting task: ${task.id} - ${task.title}`);

      const harness = new HarnessController(
        initAgent as any,
        codingAgent as any,
        visionAgent as any,
        harnessConfig
      );

      // Subscribe to harness events
      harness.on('iteration', data => {
        this.state.currentIteration++;
        this.emit('iteration', { iteration: this.state.currentIteration, taskId: data.taskId });
      });

      const result = await harness.run(task, {
        workingDir: this.config.workingDir,
        sessionId: this.state.sessionId,
        knowledge: this.config.enableLearning
          ? await this.learningEngine.getKnowledgeBase()
          : undefined,
      });

      // Update task status
      if (result.completed) {
        await this.prdManager.markTaskComplete(task.id);
        await this.prdManager.updateTaskIterations(task.id, result.iterations);

        // Record learning
        if (this.config.enableLearning) {
          await this.learningEngine.recordLearning({
            sessionId: this.state.sessionId,
            taskId: task.id,
            timestamp: new Date(),
            type: 'pattern',
            content: `Completed ${task.title} in ${result.iterations} iterations`,
          });
        }
      }

      const progress: ProgressInfo = {
        completed: result.completed
          ? this.state.progress.completed + 1
          : this.state.progress.completed,
        total: this.state.progress.total,
        percentage: 0,
        currentTaskId: undefined,
      };
      progress.percentage = Math.round((progress.completed / progress.total) * 100);

      this.updateState({ progress });
      this.emit('task:complete', { taskId: task.id, success: result.completed });
      this.emit('progress', progress);

      // Checkpoint after each task
      if (this.state.currentIteration % this.config.checkpointInterval === 0) {
        await this.checkpoint();
      }
    }
  }

  async pause(): Promise<void> {
    if (this.state.status !== 'running') return;

    this.updateState({ status: 'paused' });
    await this.agentPool.pauseAll();
    await this.checkpoint();
    this.emit('pause', this.state);
    this.logger.info('Orchestrator paused');
  }

  async resume(): Promise<void> {
    if (this.state.status !== 'paused') return;

    this.updateState({ status: 'running' });
    await this.agentPool.resumeAll();
    this.emit('resume', this.state);
    this.logger.info('Orchestrator resumed');
  }

  async stop(): Promise<void> {
    this.shouldStop = true;
    this.updateState({ status: 'stopping' });
    await this.agentPool.stopAll();
    await this.checkpoint();
    this.updateState({ status: 'idle' });
    this.emit('stop', this.state);
    this.logger.info('Orchestrator stopped');
  }

  async checkpoint(): Promise<string> {
    const checkpointId = await this.sessionManager.saveCheckpoint(this.state);
    this.emit('checkpoint', checkpointId);
    this.logger.info(`Checkpoint saved: ${checkpointId}`);
    return checkpointId;
  }

  async restore(checkpointId: string): Promise<void> {
    const state = await this.sessionManager.loadCheckpoint(checkpointId);
    this.state = state as OrchestratorState;
    this.logger.info(`Restored from checkpoint: ${checkpointId}`);
  }

  getState(): OrchestratorState {
    return {
      ...this.state,
      agents: this.agentPool.getStates(),
    };
  }

  private updateState(updates: Partial<OrchestratorState>): void {
    this.state = { ...this.state, ...updates };
  }
}

export * from './types.js';
export { AgentPool } from './agent-pool.js';
export { HarnessController, type HarnessConfig, type HarnessResult } from './harness.js';
