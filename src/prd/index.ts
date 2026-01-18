/**
 * PRD Manager
 * Manages Product Requirements Documents
 */

import * as fs from 'fs/promises';
import { z } from 'zod';
import { PRD, UserStory, PRDProgress, PRDValidationResult } from './types.js';
import { createLogger, Logger } from '../utils/logger.js';

// Zod schemas for validation
const UserStorySchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  acceptanceCriteria: z.array(z.string()),
  passes: z.boolean().default(false),
  priority: z.number(),
  dependencies: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  estimatedIterations: z.number().optional(),
  actualIterations: z.number().optional(),
  completedAt: z.string().optional(),
});

const PRDSchema = z.object({
  projectName: z.string(),
  branchName: z.string().optional(),
  userStories: z.array(UserStorySchema),
  metadata: z.object({
    version: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
    author: z.string().optional(),
  }).optional(),
});

export class PRDManager {
  private prdPath: string;
  private prd: PRD | null = null;
  private logger: Logger;

  constructor(prdPath: string = 'prd.json') {
    this.prdPath = prdPath;
    this.logger = createLogger('prd');
  }

  async load(): Promise<PRD> {
    try {
      const content = await fs.readFile(this.prdPath, 'utf-8');
      const raw = JSON.parse(content);
      this.prd = PRDSchema.parse(raw) as PRD;
      this.logger.info(`Loaded PRD with ${this.prd.userStories.length} stories`);
      return this.prd;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new Error(`PRD file not found: ${this.prdPath}`);
      }
      throw error;
    }
  }

  async save(): Promise<void> {
    if (!this.prd) {
      throw new Error('No PRD loaded');
    }

    // Update metadata
    this.prd.metadata = {
      ...this.prd.metadata,
      version: this.prd.metadata?.version ?? '1.0.0',
      createdAt: this.prd.metadata?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await fs.writeFile(
      this.prdPath,
      JSON.stringify(this.prd, null, 2),
      'utf-8'
    );
    this.logger.info('PRD saved');
  }

  getPRD(): PRD | null {
    return this.prd;
  }

  async getIncompleteTasks(): Promise<UserStory[]> {
    const prd = this.prd ?? await this.load();
    return prd.userStories
      .filter(s => !s.passes)
      .sort((a, b) => a.priority - b.priority);
  }

  async getCompletedTasks(): Promise<UserStory[]> {
    const prd = this.prd ?? await this.load();
    return prd.userStories.filter(s => s.passes);
  }

  async getTask(taskId: string): Promise<UserStory | undefined> {
    const prd = this.prd ?? await this.load();
    return prd.userStories.find(s => s.id === taskId);
  }

  async markTaskComplete(taskId: string): Promise<void> {
    const prd = this.prd ?? await this.load();
    const task = prd.userStories.find(s => s.id === taskId);

    if (task) {
      task.passes = true;
      task.completedAt = new Date().toISOString();
      await this.save();
      this.logger.info(`Task ${taskId} marked complete`);
    }
  }

  async markTaskIncomplete(taskId: string): Promise<void> {
    const prd = this.prd ?? await this.load();
    const task = prd.userStories.find(s => s.id === taskId);

    if (task) {
      task.passes = false;
      task.completedAt = undefined;
      await this.save();
      this.logger.info(`Task ${taskId} marked incomplete`);
    }
  }

  async updateTaskIterations(taskId: string, iterations: number): Promise<void> {
    const prd = this.prd ?? await this.load();
    const task = prd.userStories.find(s => s.id === taskId);

    if (task) {
      task.actualIterations = iterations;
      await this.save();
    }
  }

  getProgress(): PRDProgress {
    if (!this.prd) {
      return {
        completed: 0,
        total: 0,
        percentage: 0,
        completedStories: [],
        pendingStories: [],
      };
    }

    const completedStories = this.prd.userStories.filter(s => s.passes);
    const pendingStories = this.prd.userStories.filter(s => !s.passes);

    return {
      completed: completedStories.length,
      total: this.prd.userStories.length,
      percentage: this.prd.userStories.length > 0
        ? Math.round((completedStories.length / this.prd.userStories.length) * 100)
        : 0,
      completedStories: completedStories.map(s => s.id),
      pendingStories: pendingStories.map(s => s.id),
    };
  }

  async validate(): Promise<PRDValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      const content = await fs.readFile(this.prdPath, 'utf-8');
      let raw: unknown;

      try {
        raw = JSON.parse(content);
      } catch {
        return { valid: false, errors: ['Invalid JSON format'], warnings: [] };
      }

      // Schema validation
      try {
        PRDSchema.parse(raw);
      } catch (zodError) {
        if (zodError instanceof z.ZodError) {
          errors.push(...zodError.errors.map(e => `${e.path.join('.')}: ${e.message}`));
        }
      }

      const prd = raw as PRD;

      // Check for duplicate IDs
      const ids = prd.userStories?.map(s => s.id) ?? [];
      const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
      if (duplicates.length > 0) {
        errors.push(`Duplicate story IDs: ${[...new Set(duplicates)].join(', ')}`);
      }

      // Check dependencies exist
      for (const story of prd.userStories ?? []) {
        for (const dep of story.dependencies ?? []) {
          if (!ids.includes(dep)) {
            errors.push(`Story ${story.id} has unknown dependency: ${dep}`);
          }
        }
      }

      // Check for circular dependencies
      const circularDeps = this.findCircularDependencies(prd.userStories ?? []);
      if (circularDeps.length > 0) {
        errors.push(`Circular dependencies detected: ${circularDeps.join(', ')}`);
      }

      // Warnings
      for (const story of prd.userStories ?? []) {
        if (story.acceptanceCriteria.length === 0) {
          warnings.push(`Story ${story.id} has no acceptance criteria`);
        }
        if (!story.description || story.description.length < 10) {
          warnings.push(`Story ${story.id} has a very short description`);
        }
      }

      return {
        valid: errors.length === 0,
        errors,
        warnings,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
        warnings: [],
      };
    }
  }

  private findCircularDependencies(stories: UserStory[]): string[] {
    const circular: string[] = [];
    const storyMap = new Map(stories.map(s => [s.id, s]));

    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const dfs = (storyId: string): boolean => {
      visited.add(storyId);
      recursionStack.add(storyId);

      const story = storyMap.get(storyId);
      for (const dep of story?.dependencies ?? []) {
        if (!visited.has(dep)) {
          if (dfs(dep)) return true;
        } else if (recursionStack.has(dep)) {
          circular.push(`${storyId} -> ${dep}`);
          return true;
        }
      }

      recursionStack.delete(storyId);
      return false;
    };

    for (const story of stories) {
      if (!visited.has(story.id)) {
        dfs(story.id);
      }
    }

    return circular;
  }

  async createTemplate(projectName: string): Promise<PRD> {
    const prd: PRD = {
      projectName,
      userStories: [
        {
          id: 'US-001',
          title: 'Example User Story',
          description: 'As a user, I want to do something so that I can achieve a goal.',
          acceptanceCriteria: [
            'Criterion 1',
            'Criterion 2',
          ],
          passes: false,
          priority: 1,
        },
      ],
      metadata: {
        version: '1.0.0',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };

    this.prd = prd;
    await this.save();
    return prd;
  }
}

export * from './types.js';
