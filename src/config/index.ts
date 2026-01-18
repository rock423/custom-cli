/**
 * Configuration Manager
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { z } from 'zod';
import { RalphConfig, DEFAULT_CONFIG } from './types.js';

const ConfigSchema = z.object({
  provider: z.enum(['glm', 'claude']).default('glm'),
  model: z.string().optional(),
  maxAgents: z.number().min(1).max(10).default(3),
  maxIterationsPerTask: z.number().min(1).max(100).default(10),
  taskDistribution: z.enum(['round-robin', 'priority', 'adaptive']).default('priority'),
  enableVision: z.boolean().default(false),
  visionInterval: z.number().min(1).max(20).default(5),
  enableLearning: z.boolean().default(true),
  checkpointInterval: z.number().min(1).max(50).default(5),
  workingDir: z.string().default(process.cwd()),
  prdPath: z.string().default('prd.json'),
  agentsMdPath: z.string().default('AGENTS.md'),
});

export async function loadConfig(configPath?: string): Promise<RalphConfig> {
  const searchPaths = [
    configPath,
    '.ralph/config.json',
    'ralph.config.json',
    '.ralphrc.json',
  ].filter(Boolean) as string[];

  for (const searchPath of searchPaths) {
    try {
      const fullPath = path.isAbsolute(searchPath)
        ? searchPath
        : path.join(process.cwd(), searchPath);

      const content = await fs.readFile(fullPath, 'utf-8');
      const raw = JSON.parse(content);
      const validated = ConfigSchema.parse(raw);

      return { ...DEFAULT_CONFIG, ...validated };
    } catch {
      // Try next path
    }
  }

  // Return default config with env overrides
  return getConfigFromEnv();
}

export function getConfigFromEnv(): RalphConfig {
  const config = { ...DEFAULT_CONFIG };

  if (process.env.RALPH_PROVIDER) {
    config.provider = process.env.RALPH_PROVIDER as RalphConfig['provider'];
  }
  if (process.env.RALPH_MODEL) {
    config.model = process.env.RALPH_MODEL;
  }
  if (process.env.RALPH_MAX_AGENTS) {
    config.maxAgents = parseInt(process.env.RALPH_MAX_AGENTS);
  }
  if (process.env.RALPH_MAX_ITERATIONS) {
    config.maxIterationsPerTask = parseInt(process.env.RALPH_MAX_ITERATIONS);
  }
  if (process.env.RALPH_PRD_PATH) {
    config.prdPath = process.env.RALPH_PRD_PATH;
  }
  if (process.env.RALPH_ENABLE_VISION === 'true') {
    config.enableVision = true;
  }
  if (process.env.RALPH_ENABLE_LEARNING === 'false') {
    config.enableLearning = false;
  }

  return config;
}

export async function saveConfig(config: RalphConfig, configPath = '.ralph/config.json'): Promise<void> {
  const dir = path.dirname(configPath);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(configPath, JSON.stringify(config, null, 2));
}

export * from './types.js';
