/**
 * PRD Command
 * Manage PRD files
 */

import chalk from 'chalk';
import { loadConfig } from '../../config/index.js';
import { PRDManager } from '../../prd/index.js';

interface PRDOptions {
  path?: string;
}

export async function prdValidateCommand(options: PRDOptions = {}): Promise<void> {
  const config = await loadConfig();
  const prdPath = options.path ?? config.prdPath;

  console.log(chalk.cyan('Validating PRD:'), prdPath);
  console.log();

  const prdManager = new PRDManager(prdPath);
  const result = await prdManager.validate();

  if (result.valid) {
    console.log(chalk.green('✓ PRD is valid'));
  } else {
    console.log(chalk.red('✗ PRD validation failed'));
  }

  if (result.errors.length > 0) {
    console.log();
    console.log(chalk.red('Errors:'));
    for (const error of result.errors) {
      console.log(chalk.red('  -'), error);
    }
  }

  if (result.warnings.length > 0) {
    console.log();
    console.log(chalk.yellow('Warnings:'));
    for (const warning of result.warnings) {
      console.log(chalk.yellow('  -'), warning);
    }
  }

  console.log();
}

export async function prdListCommand(options: PRDOptions = {}): Promise<void> {
  const config = await loadConfig();
  const prdPath = options.path ?? config.prdPath;

  const prdManager = new PRDManager(prdPath);
  await prdManager.load();

  const progress = prdManager.getProgress();
  const prd = prdManager.getPRD();

  console.log(chalk.cyan.bold(`\n${prd?.projectName ?? 'PRD'}`));
  console.log(chalk.gray(`Progress: ${progress.completed}/${progress.total} (${progress.percentage}%)`));
  console.log();

  for (const story of prd?.userStories ?? []) {
    const status = story.passes ? chalk.green('✓') : chalk.gray('○');
    const priority = chalk.gray(`[P${story.priority}]`);
    const title = story.passes ? chalk.gray(story.title) : story.title;
    const iterations = story.actualIterations
      ? chalk.gray(` (${story.actualIterations} iterations)`)
      : '';

    console.log(`${status} ${story.id} ${priority} ${title}${iterations}`);
  }

  console.log();
}

export async function prdResetCommand(taskId: string, options: PRDOptions = {}): Promise<void> {
  const config = await loadConfig();
  const prdPath = options.path ?? config.prdPath;

  const prdManager = new PRDManager(prdPath);
  await prdManager.load();

  if (taskId === 'all') {
    const prd = prdManager.getPRD();
    for (const story of prd?.userStories ?? []) {
      await prdManager.markTaskIncomplete(story.id);
    }
    console.log(chalk.green('✓'), 'All tasks reset');
  } else {
    const task = await prdManager.getTask(taskId);
    if (!task) {
      console.log(chalk.red('Error:'), `Task ${taskId} not found`);
      return;
    }

    await prdManager.markTaskIncomplete(taskId);
    console.log(chalk.green('✓'), `Task ${taskId} reset`);
  }
}
