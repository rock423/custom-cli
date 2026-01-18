/**
 * Learning Engine
 * Self-learning and knowledge accumulation system
 */

import * as fs from 'fs/promises';
import {
  LearningConfig,
  LearningEntry,
  Pattern,
  PerformanceMetrics,
  TuningRecommendation,
} from './types.js';
import { createLogger, Logger } from '../utils/logger.js';

export class LearningEngine {
  private config: LearningConfig;
  private logger: Logger;
  private entries: LearningEntry[] = [];
  private patterns: Pattern[] = [];

  constructor(config: Partial<LearningConfig> = {}) {
    this.config = {
      agentsMdPath: config.agentsMdPath ?? 'AGENTS.md',
      progressFilePath: config.progressFilePath ?? 'progress.txt',
      enableAutoTuning: config.enableAutoTuning ?? true,
      patternThreshold: config.patternThreshold ?? 3,
    };
    this.logger = createLogger('learning');
  }

  async recordLearning(entry: LearningEntry): Promise<void> {
    this.entries.push(entry);

    // Record to AGENTS.md
    if (entry.type === 'pattern' || entry.type === 'convention') {
      await this.appendToAgentsMd(entry);
    }

    // Record to progress file
    await this.appendToProgressFile(entry);

    // Detect patterns
    await this.detectPatterns();

    this.logger.info(`Recorded ${entry.type}: ${entry.content.slice(0, 50)}...`);
  }

  private async appendToAgentsMd(entry: LearningEntry): Promise<void> {
    try {
      let content = '';
      try {
        content = await fs.readFile(this.config.agentsMdPath, 'utf-8');
      } catch {
        content = '# AGENTS.md\n\nProject knowledge accumulated by AI agents.\n\n';
      }

      const sectionHeader = `\n---\n\n## Session: ${entry.sessionId}\n### Task: ${entry.taskId}\n`;
      const typeHeader = this.formatEntryType(entry.type);
      const entryContent = `\n#### ${typeHeader}\n${entry.content}\n`;

      // Check if section exists
      if (content.includes(`## Session: ${entry.sessionId}`) &&
          content.includes(`### Task: ${entry.taskId}`)) {
        // Append to existing section
        const regex = new RegExp(
          `(## Session: ${entry.sessionId}[\\s\\S]*?### Task: ${entry.taskId}[\\s\\S]*?)(?=\\n---\\n|$)`
        );
        content = content.replace(regex, `$1${entryContent}`);
      } else {
        content += sectionHeader + entryContent;
      }

      await fs.writeFile(this.config.agentsMdPath, content, 'utf-8');
    } catch (error) {
      this.logger.warn(`Failed to update AGENTS.md: ${error}`);
    }
  }

  private async appendToProgressFile(entry: LearningEntry): Promise<void> {
    try {
      const line = `[${entry.timestamp.toISOString()}] [${entry.sessionId}] [${entry.taskId}] ${entry.type}: ${entry.content}\n`;
      await fs.appendFile(this.config.progressFilePath, line);
    } catch (error) {
      this.logger.warn(`Failed to update progress file: ${error}`);
    }
  }

  private formatEntryType(type: string): string {
    const mapping: Record<string, string> = {
      pattern: 'Pattern Discovered',
      gotcha: 'Gotcha Encountered',
      convention: 'Convention Established',
      recommendation: 'Recommendation',
    };
    return mapping[type] ?? type;
  }

  private async detectPatterns(): Promise<void> {
    // Simple pattern detection based on content similarity
    const contentCounts = new Map<string, number>();

    for (const entry of this.entries) {
      // Normalize content for comparison
      const normalized = entry.content.toLowerCase().trim();
      const current = contentCounts.get(normalized) ?? 0;
      contentCounts.set(normalized, current + 1);
    }

    // Find patterns that exceed threshold
    for (const [content, count] of contentCounts) {
      if (count >= (this.config.patternThreshold ?? 3)) {
        const existingPattern = this.patterns.find(
          p => p.description.toLowerCase() === content
        );

        if (existingPattern) {
          existingPattern.occurrences = count;
        } else {
          this.patterns.push({
            name: `Pattern ${this.patterns.length + 1}`,
            description: content,
            occurrences: count,
            confidence: Math.min(count / 10, 1),
          });
        }
      }
    }
  }

  async getKnowledgeBase(): Promise<string> {
    try {
      return await fs.readFile(this.config.agentsMdPath, 'utf-8');
    } catch {
      return '';
    }
  }

  async getRecentLearnings(limit = 10): Promise<LearningEntry[]> {
    return this.entries.slice(-limit);
  }

  getPatterns(): Pattern[] {
    return [...this.patterns];
  }

  analyzePerformance(metrics: PerformanceMetrics): TuningRecommendation[] {
    if (!this.config.enableAutoTuning) {
      return [];
    }

    const recommendations: TuningRecommendation[] = [];

    // Low success rate
    if (metrics.successRate < 0.6) {
      recommendations.push({
        parameter: 'maxIterationsPerTask',
        currentValue: 10,
        suggestedValue: 15,
        reason: `Low success rate (${Math.round(metrics.successRate * 100)}%) suggests tasks need more iterations`,
        priority: 'high',
      });
    }

    // High consecutive failures
    if (metrics.consecutiveFailures >= 3) {
      recommendations.push({
        parameter: 'temperature',
        currentValue: 0.7,
        suggestedValue: 0.5,
        reason: 'High consecutive failures suggest reducing temperature for more focused outputs',
        priority: 'high',
      });
    }

    // Low vision scores
    if (metrics.avgVisionScore > 0 && metrics.avgVisionScore < 70) {
      recommendations.push({
        parameter: 'visionInterval',
        currentValue: 5,
        suggestedValue: 3,
        reason: `Low vision scores (avg ${metrics.avgVisionScore}%) suggest more frequent visual checks`,
        priority: 'medium',
      });
    }

    // High token usage
    if (metrics.tokenUsage.input > 100000) {
      recommendations.push({
        parameter: 'contextPruning',
        currentValue: false,
        suggestedValue: true,
        reason: 'High input token usage suggests enabling context pruning',
        priority: 'low',
      });
    }

    return recommendations;
  }

  async exportLearnings(outputPath: string): Promise<void> {
    const data = {
      entries: this.entries,
      patterns: this.patterns,
      exportedAt: new Date().toISOString(),
    };

    await fs.writeFile(outputPath, JSON.stringify(data, null, 2));
    this.logger.info(`Learnings exported to ${outputPath}`);
  }

  async importLearnings(inputPath: string): Promise<void> {
    const content = await fs.readFile(inputPath, 'utf-8');
    const data = JSON.parse(content);

    if (data.entries) {
      this.entries.push(...data.entries);
    }
    if (data.patterns) {
      this.patterns.push(...data.patterns);
    }

    this.logger.info(`Learnings imported from ${inputPath}`);
  }
}

export * from './types.js';
