/**
 * Session Types
 */

export interface SessionConfig {
  sessionDir: string;
  checkpointDir?: string;
  maxCheckpoints?: number;
}

export interface SessionState {
  id: string;
  status: 'created' | 'running' | 'paused' | 'completed' | 'error';
  createdAt: string;
  updatedAt?: string;
  checkpoints: string[];
}

export interface Checkpoint {
  id: string;
  timestamp: string;
  state: unknown;
  metadata: CheckpointMetadata;
}

export interface CheckpointMetadata {
  reason: 'manual' | 'auto' | 'emergency' | 'task-complete';
  description?: string;
  taskId?: string;
}
