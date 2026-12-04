import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['server/test/**/*.test.mjs'],
    environment: 'node',
    // Tests never touch a real database: an unreachable address makes settings fall back to defaults
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test',
      JWT_SECRET: 'test-secret',
      DISABLE_RATE_LIMIT: '1',
    },
  },
})
