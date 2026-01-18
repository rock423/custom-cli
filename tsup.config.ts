import { defineConfig } from 'tsup';

export default defineConfig([
  // Main library
  {
    entry: ['src/index.ts'],
    format: ['esm'],
    dts: true,
    clean: true,
    sourcemap: true,
    splitting: false,
    treeshake: true,
    target: 'node18',
    outDir: 'dist',
    external: ['ink', 'react', 'ink-spinner'],
  },
  // CLI binary
  {
    entry: ['bin/ralph.ts'],
    format: ['esm'],
    dts: false,
    clean: false,
    sourcemap: true,
    splitting: false,
    treeshake: true,
    target: 'node18',
    outDir: 'dist/bin',
    external: ['ink', 'react', 'ink-spinner'],
    banner: {
      js: '#!/usr/bin/env node',
    },
  },
]);
