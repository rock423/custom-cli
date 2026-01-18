/**
 * File Write Tool
 * Write or create files
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { BaseTool } from '../base-tool.js';
import { ToolDefinition } from '../types.js';

interface FileWriteInput {
  path: string;
  content: string;
  createDirs?: boolean;
}

export class FileWriteTool extends BaseTool {
  readonly definition: ToolDefinition = {
    name: 'file_write',
    description: 'Write content to a file. Creates the file if it does not exist.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the file to write',
        },
        content: {
          type: 'string',
          description: 'Content to write to the file',
        },
        createDirs: {
          type: 'boolean',
          description: 'Create parent directories if they do not exist (default: true)',
        },
      },
      required: ['path', 'content'],
    },
  };

  async execute(input: unknown): Promise<string> {
    this.validateInput(input);
    const { path: filePath, content, createDirs = true } = input as FileWriteInput;

    const resolvedPath = this.resolvePath(filePath);

    try {
      if (createDirs) {
        const dir = path.dirname(resolvedPath);
        await fs.mkdir(dir, { recursive: true });
      }

      await fs.writeFile(resolvedPath, content, 'utf-8');

      const lines = content.split('\n').length;
      const bytes = Buffer.byteLength(content, 'utf-8');

      return `Successfully wrote ${lines} lines (${bytes} bytes) to ${filePath}`;
    } catch (error) {
      return this.formatError(error);
    }
  }
}
