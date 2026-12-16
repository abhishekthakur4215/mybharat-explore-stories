import type { Config } from 'jest';
import nextJest from 'next/jest.js';

// Ensure Next/Jest inlines the same public env used by MSW handlers.
process.env.NEXT_PUBLIC_WP_API_BASE_URL ??= 'https://wp.test';
process.env.NEXT_PUBLIC_WP_API_TOKEN ??= 'test-wp-token';
process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL ??= 'https://podcast-api.test';
process.env.PODCAST_API_TOKEN ??= 'test-podcast-token';
process.env.NEXT_PUBLIC_API_BASE_URL ??= 'https://api.test';
process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL ??= 'https://api.test';
process.env.NEXT_PUBLIC_STORIES_API_BASE_URL ??= 'https://api.test/api';
process.env.NEXT_PUBLIC_CDN_BASE_URL ??= 'https://cdn.test';
process.env.NEXT_PUBLIC_ELK_API_BASE_URL ??= 'https://search-api.test';
process.env.NEXT_PUBLIC_YUVA_BASE_URL ??= 'https://yuva.test';

const createJestConfig = nextJest({
  dir: './',
});

const config: Config = {
  coverageProvider: 'v8',
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/jest.polyfills.ts'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testMatch: [
    '<rootDir>/src/**/*.test.{ts,tsx}',
    '<rootDir>/src/__tests__/**/*.{ts,tsx}',
  ],
  testPathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/.next/',
    '<rootDir>/playwright/',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // Collect application/runtime code; type-only contracts and test support are not
  // executable production behavior.
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.test.{ts,tsx}',
    '!src/types/**',
    '!src/fixtures/**',
    '!src/mocks/**',
    '!src/test-utils/**',
  ],
  coverageThreshold: {
    global: {
      statements: 90,
      branches: 70,
      functions: 90,
      lines: 90,
    },
  },
  clearMocks: true,
};

export default createJestConfig(config);
