import type { AdminStoryRow } from '@/data/admin-stories';

import {
  buildMyStoriesListCacheKey,
  clearMyStoriesListCacheStale,
  invalidateMyStoriesListCache,
  isMyStoriesListCacheStale,
  readMyStoriesListCache,
  resetMyStoriesListCacheForTests,
  writeMyStoriesListCache,
} from '@/lib/admin/my-stories-list-cache';

const sampleRow = {
  id: '1',
  title: 'Sample',
  type: 'Article' as const,
  category: 'Test',
  createdBy: 'Author',
  dateCreated: '2026-01-01',
  status: 'Draft' as const,
  views: '—',
  likes: '—',
};

describe('my-stories-list-cache', () => {
  beforeEach(() => {
    resetMyStoriesListCacheForTests();
  });

  it('builds stable cache keys for equivalent filter sets', () => {
    const keyA = buildMyStoriesListCacheKey({
      type: 'article',
      page: 1,
      pageSize: 10,
      filters: {
        category: ['A', 'B'],
        status: ['Draft'],
        dateFrom: '',
        dateTo: '',
      },
      authorUserId: '42',
    });
    const keyB = buildMyStoriesListCacheKey({
      type: 'article',
      page: 1,
      pageSize: 10,
      filters: {
        category: ['B', 'A'],
        status: ['Draft'],
        dateFrom: '',
        dateTo: '',
      },
      authorUserId: '42',
    });
    expect(keyA).toBe(keyB);
  });

  it('reads and writes list snapshots', () => {
    const key = buildMyStoriesListCacheKey({
      type: 'written',
      page: 2,
      pageSize: 20,
      filters: {
        category: [],
        status: [],
        dateFrom: '',
        dateTo: '',
      },
      authorUserId: '7',
    });
    const snapshot = {
      rows: [sampleRow as AdminStoryRow],
      listTotal: 1,
    };
    writeMyStoriesListCache(key, snapshot);
    expect(readMyStoriesListCache(key)).toEqual(snapshot);
  });

  it('invalidates stale state per content type', () => {
    const key = buildMyStoriesListCacheKey({
      type: 'article',
      page: 1,
      pageSize: 10,
      filters: {
        category: [],
        status: [],
        dateFrom: '',
        dateTo: '',
      },
      authorUserId: '1',
    });
    writeMyStoriesListCache(key, { rows: [sampleRow as AdminStoryRow], listTotal: 1 });

    invalidateMyStoriesListCache('article');
    expect(isMyStoriesListCacheStale('article')).toBe(true);
    expect(readMyStoriesListCache(key)).toBeNull();

    clearMyStoriesListCacheStale('article');
    expect(isMyStoriesListCacheStale('article')).toBe(false);
  });
});
