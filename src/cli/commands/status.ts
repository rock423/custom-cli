/**
 * Status Command
 * Show current status and progress
 */

import chalk from 'chalk';
import { loadConfig } from '../../config/index.js';
import { PRDManager } from '../../prd/index.js';
import { SessionManager } from '../../session/index.js';

export async function statusCommand(): Promise<void> {
  const config = await loadConfig();

  console.log(chalk.cyan.bold('\nRalph CLI Status\n'));

  // PRD Status
  console.log(chalk.bold('PRD Status:'));
  try {
    const prdManager = new PRDManager(config.prdPath);
    await prdManager.load();
    const progress = prdManager.getProgress();

    console.log(chalk.gray('  Path:'), config.prdPath);
    console.log(chalk.gray('  Total Stories:'), progress.total);
    console.log(chalk.gray('  Completed:'), chalk.green(progress.completed));
    console.log(chalk.gray('  Pending:'), chalk.yellow(progress.total - progress.completed));
    console.log(chalk.gray('  Progress:'), `${progress.percentage}%`);

    // Progress bar
    const barWidth = 30;
    const filled = Math.round((progress.percentage / 100) * barWidth);
    const bar = '█'.repeat(filled) + '░'.repeat(barWidth - filled);
    console.log(chalk.gray('  ') + `[${bar}]`);
  } catch (error) {
    console.log(chalk.red('  Error loading PRD:'), (error as Error).message);
  }

  console.log();

  // Session Status
  console.log(chalk.bold('Recent Sessions:'));
  try {
    const sessionManager = new SessionManager({
      sessionDir: `${config.workingDir}/.ralph/sessions`,
    });
    const sessions = await sessionManager.listSessions();

    if (sessions.length === 0) {
      console.log(chalk.gray('  No sessions found'));
    } else {
      for (const session of sessions.slice(0, 5)) {
        const statusColor = session.status === 'completed' ? chalk.green :
          session.status === 'error' ? chalk.red :
          session.status === 'running' ? chalk.cyan :
          chalk.gray;

        console.log(
          chalk.gray('  -'),
          session.id.slice(-12),
          statusColor(`[${session.status}]`),
          chalk.gray(new Date(session.createdAt).toLocaleString())
        );
      }
    }
  } catch {
    console.log(chalk.gray('  No sessions found'));
  }

  console.log();

  // Config Status
  console.log(chalk.bold('Configuration:'));
  console.log(chalk.gray('  Provider:'), config.provider);
  console.log(chalk.gray('  Max Agents:'), config.maxAgents);
  console.log(chalk.gray('  Max Iterations:'), config.maxIterationsPerTask);
  console.log(chalk.gray('  Vision:'), config.enableVision ? 'enabled' : 'disabled');
  console.log(chalk.gray('  Learning:'), config.enableLearning ? 'enabled' : 'disabled');

  // API Key Status
  const glmKey = process.env.GLM_API_KEY;
  const claudeKey = process.env.ANTHROPIC_API_KEY;
  console.log();
  console.log(chalk.bold('API Keys:'));
  console.log(chalk.gray('  GLM:'), glmKey ? chalk.green('configured') : chalk.red('not set'));
  console.log(chalk.gray('  Claude:'), claudeKey ? chalk.green('configured') : chalk.red('not set'));

  console.log();
}
