/**
 * Learning Engine Types
 */

export interface LearningConfig {
  agentsMdPath: string;
  progressFilePath: string;
  enableAutoTuning?: boolean;
  patternThreshold?: number;
}

export interface LearningEntry {
  sessionId: string;
  taskId: string;
  timestamp: Date;
  type: 'pattern' | 'gotcha' | 'convention' | 'recommendation';
  content: string;
  metadata?: Record<string, unknown>;
}

export interface Pattern {
  name: string;
  description: string;
  occurrences: number;
  confidence: number;
}

export interface PerformanceMetrics {
  successRate: number;
  avgIterationTime: number;
  avgVisionScore: number;
  consecutiveFailures: number;
  tokenUsage: { input: number; output: number };
}

export interface TuningRecommendation {
  parameter: string;
  currentValue: unknown;
  suggestedValue: unknown;
  reason: string;
  priority: 'high' | 'medium' | 'low';
}
