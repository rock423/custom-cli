/**
 * Configuration Types
 */

import { ProviderType } from '../providers/types.js';
import { TaskDistributionStrategy } from '../core/orchestrator/types.js';

export interface RalphConfig {
  // Provider settings
  provider: ProviderType;
  model?: string;

  // Agent settings
  maxAgents: number;
  maxIterationsPerTask: number;
  taskDistribution: TaskDistributionStrategy;

  // Vision settings
  enableVision: boolean;
  visionInterval: number;

  // Learning settings
  enableLearning: boolean;

  // Session settings
  checkpointInterval: number;

  // Paths
  workingDir: string;
  prdPath: string;
  agentsMdPath: string;
}

export const DEFAULT_CONFIG: RalphConfig = {
  provider: 'glm',
  maxAgents: 3,
  maxIterationsPerTask: 10,
  taskDistribution: 'priority',
  enableVision: false,
  visionInterval: 5,
  enableLearning: true,
  checkpointInterval: 5,
  workingDir: process.cwd(),
  prdPath: 'prd.json',
  agentsMdPath: 'AGENTS.md',
};
