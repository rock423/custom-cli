/**
 * Init Command
 * Initialize Ralph CLI in a project
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import chalk from 'chalk';
import { saveConfig, DEFAULT_CONFIG } from '../../config/index.js';
import { PRDManager } from '../../prd/index.js';

interface InitOptions {
  prd?: boolean;
  force?: boolean;
}

export async function initCommand(options: InitOptions = {}): Promise<void> {
  const workingDir = process.cwd();
  console.log(chalk.cyan('Initializing Ralph CLI...'));

  // Create .ralph directory
  const ralphDir = path.join(workingDir, '.ralph');
  await fs.mkdir(ralphDir, { recursive: true });
  await fs.mkdir(path.join(ralphDir, 'sessions'), { recursive: true });

  // Create config
  const configPath = path.join(ralphDir, 'config.json');
  if (options.force || !await fileExists(configPath)) {
    await saveConfig({
      ...DEFAULT_CONFIG,
      workingDir,
    }, configPath);
    console.log(chalk.green('✓'), 'Created .ralph/config.json');
  } else {
    console.log(chalk.yellow('→'), '.ralph/config.json already exists');
  }

  // Create AGENTS.md
  const agentsMdPath = path.join(workingDir, 'AGENTS.md');
  if (options.force || !await fileExists(agentsMdPath)) {
    await fs.writeFile(agentsMdPath, `# AGENTS.md

Project knowledge accumulated by AI agents.

## Code Conventions

- Add learned conventions here

## Patterns Discovered

- Add discovered patterns here

## Gotchas

- Add gotchas and issues here

---

`);
    console.log(chalk.green('✓'), 'Created AGENTS.md');
  } else {
    console.log(chalk.yellow('→'), 'AGENTS.md already exists');
  }

  // Create prd.json if requested
  if (options.prd) {
    const prdPath = path.join(workingDir, 'prd.json');
    if (options.force || !await fileExists(prdPath)) {
      const prdManager = new PRDManager(prdPath);
      await prdManager.createTemplate('My Project');
      console.log(chalk.green('✓'), 'Created prd.json template');
    } else {
      console.log(chalk.yellow('→'), 'prd.json already exists');
    }
  }

  // Create .env.example
  const envExamplePath = path.join(workingDir, '.env.example');
  if (options.force || !await fileExists(envExamplePath)) {
    await fs.writeFile(envExamplePath, `# Ralph CLI Environment Variables

# LLM Provider (glm or claude)
RALPH_PROVIDER=glm

# GLM API Configuration
GLM_API_KEY=your_glm_api_key_here
GLM_API_URL=https://open.bigmodel.cn/api/paas/v4

# Claude API Configuration (alternative)
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# Optional Settings
RALPH_MAX_AGENTS=3
RALPH_MAX_ITERATIONS=10
RALPH_ENABLE_VISION=false
RALPH_ENABLE_LEARNING=true
`);
    console.log(chalk.green('✓'), 'Created .env.example');
  }

  console.log();
  console.log(chalk.green('Ralph CLI initialized successfully!'));
  console.log();
  console.log('Next steps:');
  console.log(chalk.gray('  1.'), 'Copy .env.example to .env and add your API keys');
  console.log(chalk.gray('  2.'), 'Edit prd.json to define your user stories');
  console.log(chalk.gray('  3.'), 'Run', chalk.cyan('ralph start'), 'to begin');
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
