/**
 * File Read Tool
 * Read file contents
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { BaseTool } from '../base-tool.js';
import { ToolDefinition } from '../types.js';

interface FileReadInput {
  path: string;
  startLine?: number;
  endLine?: number;
}

export class FileReadTool extends BaseTool {
  readonly definition: ToolDefinition = {
    name: 'file_read',
    description: 'Read the contents of a file. Can optionally read a specific line range.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the file to read',
        },
        startLine: {
          type: 'number',
          description: 'Starting line number (1-indexed, optional)',
        },
        endLine: {
          type: 'number',
          description: 'Ending line number (1-indexed, optional)',
        },
      },
      required: ['path'],
    },
  };

  async execute(input: unknown): Promise<string> {
    this.validateInput(input);
    const { path: filePath, startLine, endLine } = input as FileReadInput;

    const resolvedPath = this.resolvePath(filePath);

    try {
      const content = await fs.readFile(resolvedPath, 'utf-8');
      const lines = content.split('\n');

      if (startLine !== undefined || endLine !== undefined) {
        const start = (startLine ?? 1) - 1;
        const end = endLine ?? lines.length;
        const selectedLines = lines.slice(start, end);

        return selectedLines
          .map((line, i) => `${start + i + 1}: ${line}`)
          .join('\n');
      }

      // Add line numbers if file is reasonable size
      if (lines.length <= 500) {
        return lines.map((line, i) => `${i + 1}: ${line}`).join('\n');
      }

      return content;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return `File not found: ${filePath}`;
      }
      return this.formatError(error);
    }
  }
}
