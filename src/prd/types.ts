/**
 * PRD Types
 * Types for Product Requirements Document management
 */

export interface PRD {
  projectName: string;
  branchName?: string;
  userStories: UserStory[];
  metadata?: PRDMetadata;
}

export interface PRDMetadata {
  version: string;
  createdAt: string;
  updatedAt: string;
  author?: string;
}

export interface UserStory {
  id: string;
  title: string;
  description: string;
  acceptanceCriteria: string[];
  passes: boolean;
  priority: number;
  dependencies?: string[];
  tags?: string[];
  estimatedIterations?: number;
  actualIterations?: number;
  completedAt?: string;
}

export interface PRDProgress {
  completed: number;
  total: number;
  percentage: number;
  completedStories: string[];
  pendingStories: string[];
}

export interface PRDValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}
