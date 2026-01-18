/**
 * File Search Tool
 * Search for files matching glob patterns
 */

import { glob } from 'glob';
import { BaseTool } from '../base-tool.js';
import { ToolDefinition } from '../types.js';

interface FileSearchInput {
  pattern: string;
  path?: string;
  limit?: number;
  ignore?: string[];
}

export class FileSearchTool extends BaseTool {
  readonly definition: ToolDefinition = {
    name: 'file_search',
    description: 'Search for files matching a glob pattern. Returns a list of matching file paths.',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'Glob pattern to match files (e.g., "**/*.ts", "src/**/*.tsx")',
        },
        path: {
          type: 'string',
          description: 'Directory to search in (default: current directory)',
        },
        limit: {
          type: 'number',
          description: 'Maximum number of results (default: 50)',
        },
        ignore: {
          type: 'array',
          description: 'Patterns to ignore',
          items: { type: 'string' },
        },
      },
      required: ['pattern'],
    },
  };

  private indexCache: Map<string, string[]> = new Map();

  async execute(input: unknown): Promise<string> {
    this.validateInput(input);
    const { pattern, path, limit = 50, ignore = [] } = input as FileSearchInput;

    const searchPath = path ? this.resolvePath(path) : this.context.workingDir;
    const defaultIgnore = ['node_modules/**', '.git/**', 'dist/**', 'build/**'];

    try {
      const files = await glob(pattern, {
        cwd: searchPath,
        nodir: true,
        ignore: [...defaultIgnore, ...ignore],
        absolute: false,
      });

      const limited = files.slice(0, limit);

      if (limited.length === 0) {
        return `No files found matching pattern: ${pattern}`;
      }

      const result = limited.join('\n');
      const truncated = files.length > limit ? `\n... (${files.length - limit} more files)` : '';

      return result + truncated;
    } catch (error) {
      return this.formatError(error);
    }
  }

  async buildIndex(): Promise<void> {
    const extensions = ['ts', 'tsx', 'js', 'jsx', 'json', 'md', 'css', 'html'];

    for (const ext of extensions) {
      const files = await glob(`**/*.${ext}`, {
        cwd: this.context.workingDir,
        nodir: true,
        ignore: ['node_modules/**', '.git/**'],
      });
      this.indexCache.set(ext, files);
    }
  }

  getFromIndex(extension: string): string[] {
    return this.indexCache.get(extension) ?? [];
  }
}
