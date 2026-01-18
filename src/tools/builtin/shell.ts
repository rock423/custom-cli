/**
 * Shell Tool
 * Execute shell commands
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import { BaseTool } from '../base-tool.js';
import { ToolDefinition } from '../types.js';

const execAsync = promisify(exec);

interface ShellInput {
  command: string;
  cwd?: string;
  timeout?: number;
}

export class ShellTool extends BaseTool {
  readonly definition: ToolDefinition = {
    name: 'shell',
    description: 'Execute a shell command and return the output.',
    inputSchema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'The command to execute',
        },
        cwd: {
          type: 'string',
          description: 'Working directory (default: project root)',
        },
        timeout: {
          type: 'number',
          description: 'Timeout in milliseconds (default: 60000)',
        },
      },
      required: ['command'],
    },
  };

  private allowedCommands = [
    // File operations
    'ls', 'cat', 'head', 'tail', 'find', 'grep', 'wc', 'stat',
    // Node/npm
    'npm', 'npx', 'node', 'bun', 'pnpm', 'yarn',
    // TypeScript
    'tsc', 'tsx',
    // Build tools
    'vite', 'esbuild', 'tsup', 'rollup', 'webpack',
    // Linting/formatting
    'eslint', 'prettier', 'biome',
    // Testing
    'vitest', 'jest', 'mocha',
    // Git
    'git',
    // Directory
    'mkdir', 'touch', 'cp', 'mv', 'rm', 'pwd',
    // iOS/macOS
    'xcrun', 'xcodebuild', 'swift', 'pod', 'open',
    // Capacitor
    'cap', 'ionic',
    // Misc
    'echo', 'which', 'env', 'curl', 'jq',
  ];

  async execute(input: unknown): Promise<string> {
    this.validateInput(input);
    const { command, cwd, timeout = 60000 } = input as ShellInput;

    // Extract the base command
    const baseCmd = command.trim().split(/\s+/)[0];

    // Check if command is allowed
    if (!this.allowedCommands.includes(baseCmd)) {
      return `Error: Command "${baseCmd}" is not in the allowed list. Allowed: ${this.allowedCommands.slice(0, 10).join(', ')}...`;
    }

    const workingDir = cwd ? this.resolvePath(cwd) : this.context.workingDir;

    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: workingDir,
        timeout,
        maxBuffer: 10 * 1024 * 1024, // 10MB
        env: { ...process.env, FORCE_COLOR: '0' },
      });

      let output = stdout;
      if (stderr && !stdout) {
        output = stderr;
      } else if (stderr) {
        output = `${stdout}\n\nSTDERR:\n${stderr}`;
      }

      if (!output.trim()) {
        return 'Command completed successfully (no output)';
      }

      // Truncate if too long
      const maxLength = 50000;
      if (output.length > maxLength) {
        return output.slice(0, maxLength) + '\n... (output truncated)';
      }

      return output;
    } catch (error) {
      const err = error as Error & { stdout?: string; stderr?: string; code?: number };

      if (err.stdout || err.stderr) {
        return `Command failed with exit code ${err.code ?? 'unknown'}:\n${err.stdout || ''}\n${err.stderr || ''}`;
      }

      return this.formatError(error);
    }
  }
}
