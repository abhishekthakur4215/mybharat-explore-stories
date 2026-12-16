import '@testing-library/jest-dom';
import * as React from 'react';

import { server } from '@/mocks/server';

process.env.NEXT_PUBLIC_WP_BLOG_API_BASE_URL =
  process.env.NEXT_PUBLIC_WP_BLOG_API_BASE_URL ||
  process.env.NEXT_PUBLIC_WP_API_BASE_URL ||
  'https://wp.test/wp-json/mybharat/v1';
process.env.NEXT_PUBLIC_WP_API_TOKEN =
  process.env.NEXT_PUBLIC_WP_API_TOKEN || 'test-wp-token';
process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL =
  process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL || 'https://podcast-api.test';
process.env.PODCAST_API_TOKEN = process.env.PODCAST_API_TOKEN || 'test-podcast-token';
process.env.NEXT_PUBLIC_API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.test';
process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL =
  process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL || 'https://api.test';
process.env.NEXT_PUBLIC_STORIES_API_BASE_URL =
  process.env.NEXT_PUBLIC_STORIES_API_BASE_URL || 'https://api.test/api';
process.env.NEXT_PUBLIC_ELK_API_BASE_URL =
  process.env.NEXT_PUBLIC_ELK_API_BASE_URL || 'https://search-api.test';
process.env.NEXT_PUBLIC_CDN_BASE_URL =
  process.env.NEXT_PUBLIC_CDN_BASE_URL || 'https://cdn.test';
process.env.NEXT_PUBLIC_TENANT_ID =
  process.env.NEXT_PUBLIC_TENANT_ID || 'MYB0001';
process.env.NEXT_PUBLIC_YUVA_BASE_URL =
  process.env.NEXT_PUBLIC_YUVA_BASE_URL || 'https://yuva.test';
process.env.SEARCH_API_BASE_URL =
  process.env.SEARCH_API_BASE_URL || 'https://search-api.test';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  redirect: jest.fn(),
  notFound: jest.fn(),
}));

jest.mock('next/link', () => {
  return {
    __esModule: true,
    default: (props: {
      children: React.ReactNode;
      href: string;
      prefetch?: boolean;
      replace?: boolean;
      [key: string]: unknown;
    }) => {
      const { children, href, ...rest } = props;
      const anchorProps = Object.fromEntries(
        Object.entries(rest).filter(
          ([key]) => key !== 'prefetch' && key !== 'replace',
        ),
      );
      return React.createElement('a', { href, ...anchorProps }, children);
    },
  };
});

if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

if (typeof window !== 'undefined' && !window.ResizeObserver) {
  class ResizeObserverMock {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  }
  window.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
}

if (typeof window !== 'undefined' && !window.IntersectionObserver) {
  class IntersectionObserverMock {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  }
  window.IntersectionObserver =
    IntersectionObserverMock as unknown as typeof IntersectionObserver;
}

if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = jest.fn();
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
  sessionStorage.clear();
});
afterAll(() => server.close());
