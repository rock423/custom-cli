/**
 * Code Search Tool
 * Search for patterns in code files
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { glob } from 'glob';
import { BaseTool } from '../base-tool.js';
import { ToolDefinition } from '../types.js';

interface CodeSearchInput {
  pattern: string;
  filePattern?: string;
  path?: string;
  caseSensitive?: boolean;
  maxResults?: number;
}

interface SearchResult {
  file: string;
  line: number;
  content: string;
}

export class CodeSearchTool extends BaseTool {
  readonly definition: ToolDefinition = {
    name: 'code_search',
    description: 'Search for a pattern in code files. Returns matching lines with file paths and line numbers.',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'The pattern to search for (supports regex)',
        },
        filePattern: {
          type: 'string',
          description: 'Glob pattern for files to search (e.g., "**/*.ts")',
        },
        path: {
          type: 'string',
          description: 'Directory to search in',
        },
        caseSensitive: {
          type: 'boolean',
          description: 'Whether the search is case sensitive (default: false)',
        },
        maxResults: {
          type: 'number',
          description: 'Maximum number of results (default: 50)',
        },
      },
      required: ['pattern'],
    },
  };

  async execute(input: unknown): Promise<string> {
    this.validateInput(input);
    const {
      pattern,
      filePattern = '**/*.{ts,tsx,js,jsx,json,md}',
      path: searchPath,
      caseSensitive = false,
      maxResults = 50,
    } = input as CodeSearchInput;

    const basePath = searchPath ? this.resolvePath(searchPath) : this.context.workingDir;

    try {
      const regex = new RegExp(pattern, caseSensitive ? 'g' : 'gi');
      const files = await glob(filePattern, {
        cwd: basePath,
        nodir: true,
        ignore: ['node_modules/**', '.git/**', 'dist/**'],
        absolute: true,
      });

      const results: SearchResult[] = [];

      for (const file of files) {
        if (results.length >= maxResults) break;

        try {
          const content = await fs.readFile(file, 'utf-8');
          const lines = content.split('\n');

          for (let i = 0; i < lines.length; i++) {
            if (results.length >= maxResults) break;

            if (regex.test(lines[i])) {
              const relativePath = path.relative(basePath, file);
              results.push({
                file: relativePath,
                line: i + 1,
                content: lines[i].trim(),
              });
            }
            regex.lastIndex = 0;
          }
        } catch {
          // Skip files that can't be read
        }
      }

      if (results.length === 0) {
        return `No matches found for pattern: ${pattern}`;
      }

      const output = results
        .map(r => `${r.file}:${r.line}: ${r.content}`)
        .join('\n');

      return output;
    } catch (error) {
      return this.formatError(error);
    }
  }
}
