import fs from 'node:fs';
import path from 'node:path';

import {
  DOCUMENTED_ENV_KEYS,
  resolveAppApiBaseUrl,
  resolveArticleApiBaseUrl,
  resolveBlogWpApiBase,
  resolveFeaturedApiBaseUrl,
  resolvePlatformBaseUrl,
  resolveSearchApiBaseUrl,
  resolveYouthPublicProfileUrl,
} from '@/lib/env';

function parseEnvExample(filePath: string): Record<string, string> {
  const raw = fs.readFileSync(filePath, 'utf8');
  const entries: Record<string, string> = {};

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    entries[key] = value;
  }

  return entries;
}

describe('.env.example parity', () => {
  const envExamplePath = path.join(process.cwd(), '.env.example');
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('lists every .env.example key in DOCUMENTED_ENV_KEYS', () => {
    const example = parseEnvExample(envExamplePath);
    const keys = Object.keys(example);

    expect(keys.length).toBeGreaterThan(0);

    for (const key of keys) {
      expect(DOCUMENTED_ENV_KEYS).toContain(key);
    }
  });

  it('resolves service URLs from .env.example values', () => {
    const example = parseEnvExample(envExamplePath);
    process.env = { ...originalEnv, ...example };
    delete process.env.SEARCH_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_BASE_URL;
    delete process.env.NEXT_PUBLIC_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_FEATURED_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_WP_API_BASE_URL;
    delete process.env.WP_API_BASE_URL;

    expect(resolvePlatformBaseUrl()).toBe('http://localhost:3000');
    expect(resolveYouthPublicProfileUrl()).toBe(
      'https://yuva-beta.mybharats.in/ypp/youth-public-profile',
    );
    expect(resolveAppApiBaseUrl()).toBe('https://api-beta.mybharats.in/api');
    expect(resolveArticleApiBaseUrl()).toBe(
      'https://api-beta.mybharats.in/api/v1',
    );
    expect(resolveFeaturedApiBaseUrl()).toBe(
      'https://api-beta.mybharats.in/api',
    );
    expect(resolveSearchApiBaseUrl()).toBe(
      'https://search-api-beta.mybharats.in',
    );
    expect(resolveBlogWpApiBase()).toBe(
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1',
    );
  });
});
