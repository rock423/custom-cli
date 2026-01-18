/**
 * File Edit Tool
 * Edit files by replacing text
 */

import * as fs from 'fs/promises';
import { BaseTool } from '../base-tool.js';
import { ToolDefinition } from '../types.js';

interface FileEditInput {
  path: string;
  oldText: string;
  newText: string;
  replaceAll?: boolean;
}

export class FileEditTool extends BaseTool {
  readonly definition: ToolDefinition = {
    name: 'file_edit',
    description: 'Edit a file by replacing specific text. The old text must be unique in the file unless replaceAll is true.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the file to edit',
        },
        oldText: {
          type: 'string',
          description: 'The text to find and replace',
        },
        newText: {
          type: 'string',
          description: 'The replacement text',
        },
        replaceAll: {
          type: 'boolean',
          description: 'Replace all occurrences (default: false)',
        },
      },
      required: ['path', 'oldText', 'newText'],
    },
  };

  async execute(input: unknown): Promise<string> {
    this.validateInput(input);
    const { path: filePath, oldText, newText, replaceAll = false } = input as FileEditInput;

    const resolvedPath = this.resolvePath(filePath);

    try {
      const content = await fs.readFile(resolvedPath, 'utf-8');

      // Check how many occurrences
      const occurrences = content.split(oldText).length - 1;

      if (occurrences === 0) {
        return `Error: Could not find the specified text in ${filePath}`;
      }

      if (occurrences > 1 && !replaceAll) {
        return `Error: Found ${occurrences} occurrences of the text. Use replaceAll=true to replace all, or provide more context to make the match unique.`;
      }

      // Perform replacement
      let newContent: string;
      if (replaceAll) {
        newContent = content.split(oldText).join(newText);
      } else {
        newContent = content.replace(oldText, newText);
      }

      await fs.writeFile(resolvedPath, newContent, 'utf-8');

      const replacements = replaceAll ? occurrences : 1;
      return `Successfully replaced ${replacements} occurrence(s) in ${filePath}`;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return `File not found: ${filePath}`;
      }
      return this.formatError(error);
    }
  }
}
