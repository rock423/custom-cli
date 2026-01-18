/**
 * Agent System Types
 * Core types for the agent system following Anthropic's harness patterns
 */

import { LLMProvider } from '../../providers/types.js';
import { Tool } from '../../tools/types.js';

export type AgentType = 'initializer' | 'coding' | 'review' | 'vision';
export type AgentStatus = 'idle' | 'working' | 'paused' | 'error' | 'completed';

export interface AgentConfig {
  id: string;
  name: string;
  type: AgentType;
  provider: LLMProvider;
  tools: Tool[];
  model?: string;
  maxIterations?: number;
  temperature?: number;
}

export interface AgentState {
  id: string;
  type: AgentType;
  status: AgentStatus;
  currentTask?: string;
  iteration: number;
  consecutiveFailures: number;
  lastError?: string;
  startTime?: Date;
  endTime?: Date;
}

export interface AgentContext {
  workingDir: string;
  sessionId: string;
  prdPath?: string;
  agentsMdPath?: string;
  knowledge?: string;
  initializerPlan?: InitializerPlan;
  previousResult?: AgentResult;
}

export interface AgentResult {
  success: boolean;
  completed: boolean;
  taskId?: string;
  phase?: string;
  data?: Record<string, unknown>;
  errors?: string[];
  filesModified?: string[];
  tokensUsed?: { input: number; output: number };
}

export interface InitializerPlan {
  taskId: string;
  analysis: string;
  steps: PlanStep[];
  files: FileOperation[];
  risks: string[];
  acceptanceCriteria: string[];
}

export interface PlanStep {
  id: number;
  description: string;
  type: 'code' | 'test' | 'config' | 'docs';
  files: string[];
  dependencies?: number[];
}

export interface FileOperation {
  path: string;
  operation: 'create' | 'modify' | 'delete';
  description: string;
}

export interface TaskAnalysis {
  taskId: string;
  complexity: 'low' | 'medium' | 'high';
  estimatedIterations: number;
  dependencies: string[];
  risks: string[];
}
