/**
 * Git Tool
 * Git operations for version control
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import { BaseTool } from '../base-tool.js';
import { ToolDefinition } from '../types.js';

const execAsync = promisify(exec);

interface GitInput {
  operation: 'status' | 'add' | 'commit' | 'diff' | 'log' | 'branch' | 'checkout' | 'stash' | 'reset';
  args?: string;
  message?: string;
}

export class GitTool extends BaseTool {
  readonly definition: ToolDefinition = {
    name: 'git',
    description: 'Perform git operations for version control.',
    inputSchema: {
      type: 'object',
      properties: {
        operation: {
          type: 'string',
          description: 'Git operation to perform',
          enum: ['status', 'add', 'commit', 'diff', 'log', 'branch', 'checkout', 'stash', 'reset'],
        },
        args: {
          type: 'string',
          description: 'Additional arguments for the operation',
        },
        message: {
          type: 'string',
          description: 'Commit message (for commit operation)',
        },
      },
      required: ['operation'],
    },
  };

  async execute(input: unknown): Promise<string> {
    this.validateInput(input);
    const { operation, args, message } = input as GitInput;

    try {
      let command: string;

      switch (operation) {
        case 'status':
          command = 'git status';
          break;
        case 'add':
          command = `git add ${args ?? '.'}`;
          break;
        case 'commit':
          if (!message) {
            return 'Error: Commit message is required';
          }
          command = `git commit -m "${message.replace(/"/g, '\\"')}"`;
          break;
        case 'diff':
          command = `git diff ${args ?? ''}`;
          break;
        case 'log':
          command = `git log --oneline -n ${args ?? '10'}`;
          break;
        case 'branch':
          command = `git branch ${args ?? ''}`;
          break;
        case 'checkout':
          if (!args) {
            return 'Error: Branch name or file path required for checkout';
          }
          command = `git checkout ${args}`;
          break;
        case 'stash':
          command = `git stash ${args ?? ''}`;
          break;
        case 'reset':
          command = `git reset ${args ?? ''}`;
          break;
        default:
          return `Error: Unknown operation: ${operation}`;
      }

      const { stdout, stderr } = await execAsync(command, {
        cwd: this.context.workingDir,
        timeout: 30000,
      });

      if (stderr && !stdout) {
        return stderr;
      }

      return stdout || `Git ${operation} completed successfully`;
    } catch (error) {
      return this.formatError(error);
    }
  }
}
