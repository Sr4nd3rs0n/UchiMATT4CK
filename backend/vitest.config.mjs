import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ['./tests/setup.js'],
    testTimeout: 30000,
    env: {
      JWT_SECRET: 'test-jwt-secret-for-unit-tests-only',
      ENCRYPTION_MASTER_KEY: 'test-encryption-master-key-32chars!!',
      PORT: '7777',
      MONGO_URI: 'will-be-overridden-by-memory-server',
      NODE_ENV: 'test',
      LOGIN_RATE_LIMIT_MAX: '10000',
      API_RATE_LIMIT_MAX: '100000'
    }
  }
});
