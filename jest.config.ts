import type { Config } from 'jest';
import nextJest from 'next/jest.js';

// Ensure Next/Jest inlines the same public env used by MSW handlers.
process.env.NEXT_PUBLIC_WP_API_BASE_URL ??= 'https://wp.test';
process.env.NEXT_PUBLIC_WP_API_TOKEN ??= 'test-wp-token';
process.env.NEXT_PUBLIC_BLOG_CDN_BASE_URL ??= 'https://cdn.test';
process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL ??= 'https://podcast-api.test';
process.env.PODCAST_API_TOKEN ??= 'test-podcast-token';
process.env.NEXT_PUBLIC_API_BASE_URL ??= 'https://api.test';
process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL ??= 'https://api.test';
process.env.NEXT_PUBLIC_FEATURED_API_BASE_URL ??= 'https://api.test/api';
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
  // Applicable business logic gate (see docs/TEST_REPORT.md for UI / static data skipped).
  collectCoverageFrom: [
    'src/lib/**/*.{ts,tsx}',
    'src/utils/**/*.{ts,tsx}',
    'src/data/journey-filters.ts',
    'src/data/podcast-form.ts',
    'src/data/written-story-form.ts',
    'src/data/reel-media-form.ts',
    'src/data/admin-create.ts',
    'src/data/admin-stories.ts',
    'src/data/rejection-reasons.ts',
    'src/contexts/ModerationDecisionsContext.tsx',
    'src/constants/constants.ts',
    '!src/**/*.d.ts',
    '!src/**/*.test.{ts,tsx}',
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
