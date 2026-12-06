import { defineConfig } from 'vitest/config'
import path from 'path'

// Test setup for HireNova AI (Phase 2). Runs the real lib/ code in Node:
// the CDN libraries the browser loads (pdf.js, mammoth, jsPDF) are provided
// from devDependencies pinned to the same versions — see tests/setup/env.js.
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname), 'server-only': path.resolve(__dirname, 'tests/setup/server-only.js') } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    setupFiles: ['tests/setup/env.js'],
    globalSetup: ['tests/setup/build-fixtures.js'],
    testTimeout: 60000,
    hookTimeout: 120000,
    reporters: ['default', ['json', { outputFile: 'tests/reports/results.json' }]],
  },
})
