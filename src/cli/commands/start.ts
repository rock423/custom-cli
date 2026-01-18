/**
 * Start Command
 * Start the orchestrator with TUI
 */

import React from 'react';
import { render } from 'ink';
import chalk from 'chalk';
import { loadConfig } from '../../config/index.js';
import { Orchestrator } from '../../core/orchestrator/index.js';
import { App } from '../../tui/App.js';

interface StartOptions {
  provider?: string;
  model?: string;
  maxAgents?: number;
  maxIterations?: number;
  prd?: string;
  noTui?: boolean;
  vision?: boolean;
}

export async function startCommand(options: StartOptions = {}): Promise<void> {
  // Load config
  const config = await loadConfig();

  // Apply CLI overrides
  if (options.provider) {
    config.provider = options.provider as 'glm' | 'claude';
  }
  if (options.model) {
    config.model = options.model;
  }
  if (options.maxAgents) {
    config.maxAgents = options.maxAgents;
  }
  if (options.maxIterations) {
    config.maxIterationsPerTask = options.maxIterations;
  }
  if (options.prd) {
    config.prdPath = options.prd;
  }
  if (options.vision) {
    config.enableVision = true;
  }

  // Check for API key
  const apiKeyVar = config.provider === 'glm' ? 'GLM_API_KEY' : 'ANTHROPIC_API_KEY';
  if (!process.env[apiKeyVar]) {
    console.error(chalk.red('Error:'), `${apiKeyVar} environment variable not set`);
    console.log(chalk.gray('Set it in your .env file or export it in your shell'));
    process.exit(1);
  }

  // Create orchestrator
  const orchestrator = new Orchestrator(config);

  if (options.noTui) {
    // Simple console output mode
    console.log(chalk.cyan('Starting Ralph CLI...'));
    console.log(chalk.gray('Provider:'), config.provider);
    console.log(chalk.gray('Max Agents:'), config.maxAgents);
    console.log(chalk.gray('PRD:'), config.prdPath);
    console.log();

    orchestrator.on('start', (state) => {
      console.log(chalk.green('Session started:'), state.sessionId);
    });

    orchestrator.on('task:start', ({ taskId }) => {
      console.log(chalk.cyan('→ Starting task:'), taskId);
    });

    orchestrator.on('task:complete', ({ taskId, success }) => {
      if (success) {
        console.log(chalk.green('✓ Completed:'), taskId);
      } else {
        console.log(chalk.red('✗ Failed:'), taskId);
      }
    });

    orchestrator.on('progress', (progress) => {
      console.log(chalk.gray(`Progress: ${progress.completed}/${progress.total} (${progress.percentage}%)`));
    });

    orchestrator.on('complete', () => {
      console.log(chalk.green('\nAll tasks completed!'));
    });

    orchestrator.on('error', (err) => {
      console.error(chalk.red('Error:'), err.message);
    });

    await orchestrator.start();
  } else {
    // TUI mode
    const { waitUntilExit } = render(
      React.createElement(App, {
        orchestrator,
        provider: config.provider,
      })
    );

    // Start orchestrator after render
    orchestrator.start().catch(err => {
      console.error(chalk.red('Error:'), err.message);
    });

    await waitUntilExit();
  }
}
