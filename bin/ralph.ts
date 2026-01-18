/**
 * Ralph CLI Entry Point
 */

import { Command } from 'commander';
import { config } from 'dotenv';
import { initCommand } from '../src/cli/commands/init.js';
import { startCommand } from '../src/cli/commands/start.js';
import { statusCommand } from '../src/cli/commands/status.js';
import { prdValidateCommand, prdListCommand, prdResetCommand } from '../src/cli/commands/prd.js';

// Load environment variables
config();

const program = new Command();

program
  .name('ralph')
  .description('Multi-provider LLM agent orchestration CLI')
  .version('1.0.0');

// Init command
program
  .command('init')
  .description('Initialize Ralph CLI in current directory')
  .option('--prd', 'Create a sample prd.json file')
  .option('-f, --force', 'Overwrite existing files')
  .action(initCommand);

// Start command
program
  .command('start')
  .description('Start the agent orchestrator')
  .option('-p, --provider <provider>', 'LLM provider (glm or claude)')
  .option('-m, --model <model>', 'Model to use')
  .option('-a, --max-agents <number>', 'Maximum parallel agents', parseInt)
  .option('-i, --max-iterations <number>', 'Maximum iterations per task', parseInt)
  .option('--prd <path>', 'Path to PRD file')
  .option('--no-tui', 'Disable TUI mode')
  .option('--vision', 'Enable vision analysis')
  .action(startCommand);

// Status command
program
  .command('status')
  .description('Show current status and progress')
  .action(statusCommand);

// PRD commands
const prdCmd = program
  .command('prd')
  .description('PRD management commands');

prdCmd
  .command('validate')
  .description('Validate PRD file')
  .option('--path <path>', 'Path to PRD file')
  .action(prdValidateCommand);

prdCmd
  .command('list')
  .description('List all user stories')
  .option('--path <path>', 'Path to PRD file')
  .action(prdListCommand);

prdCmd
  .command('reset <taskId>')
  .description('Reset task status (use "all" to reset all)')
  .option('--path <path>', 'Path to PRD file')
  .action(prdResetCommand);

// Parse and execute
program.parse();
