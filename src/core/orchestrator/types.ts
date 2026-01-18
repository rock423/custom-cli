/**
 * Orchestrator Types
 */

import { AgentState } from '../agents/types.js';
import { ProviderType } from '../../providers/types.js';

export type OrchestratorStatus = 'idle' | 'running' | 'paused' | 'stopping' | 'completed' | 'error';
export type TaskDistributionStrategy = 'round-robin' | 'priority' | 'adaptive';

export interface OrchestratorConfig {
  maxAgents: number;
  maxIterationsPerTask: number;
  taskDistribution: TaskDistributionStrategy;
  enableVision: boolean;
  visionInterval: number;
  enableLearning: boolean;
  checkpointInterval: number;
  provider: ProviderType;
  model?: string;
  workingDir: string;
  prdPath: string;
  agentsMdPath?: string;
}

export interface OrchestratorState {
  status: OrchestratorStatus;
  sessionId: string;
  startTime: Date;
  progress: ProgressInfo;
  agents: AgentState[];
  currentIteration: number;
  errors: string[];
}

export interface ProgressInfo {
  completed: number;
  total: number;
  percentage: number;
  currentTaskId?: string;
}

export interface TaskAssignment {
  agentId: string;
  taskId: string;
  priority: number;
}

export type OrchestratorEvents = {
  'start': OrchestratorState;
  'progress': ProgressInfo;
  'task:start': { taskId: string; agentId: string };
  'task:complete': { taskId: string; success: boolean };
  'iteration': { iteration: number; taskId?: string };
  'checkpoint': string;
  'pause': OrchestratorState;
  'resume': OrchestratorState;
  'stop': OrchestratorState;
  'complete': OrchestratorState;
  'error': Error;
  [key: string]: unknown;
}
