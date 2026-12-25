import { defineConfig } from 'vitest/config';

// Runs against the Firebase Realtime Database emulator (npm run test:rules)
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.js'],
    fileParallelism: false,
    testTimeout: 15000
  }
});
