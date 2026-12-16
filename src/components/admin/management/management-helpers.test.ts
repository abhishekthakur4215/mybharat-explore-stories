import { render } from '@testing-library/react';
import { createElement } from 'react';

import {
  canEditStoryRow,
  createEmptyFilters,
  getVisiblePages,
  matchesFilters,
  normalizeMyStoriesActionMessage,
  shouldIncludeArticles,
  shouldIncludeMedia,
  shouldIncludePodcasts,
  shouldIncludeReels,
  shouldIncludeWrittenStories,
  storyEditHref,
} from '@/components/admin/management/management-helpers';
import { DeleteIcon } from '@/components/admin/management/AdminIcons';
import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';
import type { AdminStoryRow } from '@/data/admin-stories';

function baseRow(overrides: Partial<AdminStoryRow>): AdminStoryRow {
  return {
    id: 'row-1',
    title: 'Sample',
    type: 'Blog',
    category: 'Volunteering',
    createdBy: 'Author',
    dateCreated: '1 Jan',
    status: 'Draft',
    views: '—',
    likes: '—',
    ...overrides,
  };
}

describe('management-helpers podcast edit', () => {
  it('does not allow editing podcasts', () => {
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Draft' })),
    ).toBe(false);
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Pending' })),
    ).toBe(false);
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Rejected' })),
    ).toBe(false);
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Published' })),
    ).toBe(false);
  });

  it('builds podcast edit href from podcastId', () => {
    expect(
      storyEditHref(
        baseRow({
          type: 'Podcast',
          status: 'Pending',
          podcastId: 'enc-77',
          id: 'slug-77',
        }),
      ),
    ).toBe(`${ADMIN_CREATE_ROUTES.podcast}?id=enc-77&type=podcast`);
  });
});

describe('management-helpers reel edit', () => {
  it('allows editing draft reels only', () => {
    expect(
      canEditStoryRow(baseRow({ type: 'Reel', status: 'Draft' })),
    ).toBe(true);
    expect(
      canEditStoryRow(baseRow({ type: 'Reel', status: 'Pending' })),
    ).toBe(false);
    expect(
      canEditStoryRow(baseRow({ type: 'Reel', status: 'Published' })),
    ).toBe(false);
  });

  it('builds reel edit href from row id', () => {
    expect(
      storyEditHref(baseRow({ type: 'Reel', status: 'Draft', id: '99' })),
    ).toBe(`${ADMIN_CREATE_ROUTES.reel}?id=99&type=reel`);
  });
});

describe('management-helpers media edit', () => {
  it('allows editing draft media only and builds media edit href', () => {
    expect(
      canEditStoryRow(baseRow({ type: 'Media', status: 'Draft' })),
    ).toBe(true);
    expect(
      canEditStoryRow(baseRow({ type: 'Media', status: 'Pending' })),
    ).toBe(false);
    expect(
      storyEditHref(baseRow({ type: 'Media', status: 'Draft', id: 'media-1' })),
    ).toBe(`${ADMIN_CREATE_ROUTES.media}?id=media-1&type=media`);
  });
});

describe('normalizeMyStoriesActionMessage', () => {
  it('keeps app-authored return messages unchanged', () => {
    expect(
      normalizeMyStoriesActionMessage(
        'Blog saved as draft successfully.',
        'written',
      ),
    ).toBe('Blog saved as draft successfully.');
  });

  it('maps API queued messages to submitted copy', () => {
    expect(
      normalizeMyStoriesActionMessage('Blog queued for approval', 'written'),
    ).toBe('Blog submitted for review successfully.');
    expect(
      normalizeMyStoriesActionMessage('Blog queued successfully', 'written'),
    ).toBe('Blog submitted for review successfully.');
  });

  it('preserves duplicate success copy', () => {
    expect(
      normalizeMyStoriesActionMessage(
        'Draft copy created for “Copy of Demo”.',
        'written',
      ),
    ).toBe('Draft copy created for “Copy of Demo”.');
  });

  it('normalizes empty, draft, queued, and generic messages for every content type', () => {
    for (const type of [
      'article',
      'podcast',
      'reel',
      'media',
      'image-gallery',
      'video',
      'written',
    ] as const) {
      expect(normalizeMyStoriesActionMessage('', type)).toContain('saved');
      expect(normalizeMyStoriesActionMessage('raw API msg', type)).toContain(
        'saved',
      );
      expect(normalizeMyStoriesActionMessage('saved as draft', type)).toContain(
        'draft',
      );
      expect(
        normalizeMyStoriesActionMessage('submitted for review', type),
      ).toContain('submitted');
    }
  });
});

describe('management pagination, filters, and fallback edit href', () => {
  it('computes visible pages across short, start, end, and middle windows', () => {
    expect(getVisiblePages(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(getVisiblePages(3, 10)).toEqual([1, 2, 3, 4, 5, 6, 'ellipsis', 10]);
    expect(getVisiblePages(8, 10)).toEqual([
      1,
      'ellipsis',
      5,
      6,
      7,
      8,
      9,
      10,
    ]);
    expect(getVisiblePages(5, 10)).toEqual([
      1,
      'ellipsis',
      4,
      5,
      6,
      'ellipsis',
      10,
    ]);
  });

  it('matches filters across contentType, category, status, and date bounds', () => {
    const base = createEmptyFilters('Article');
    expect(shouldIncludeArticles(base)).toBe(true);
    expect(shouldIncludeWrittenStories(base)).toBe(false);
    expect(shouldIncludePodcasts(base)).toBe(false);
    expect(shouldIncludeReels(base)).toBe(false);
    expect(shouldIncludeMedia(base)).toBe(false);

    const row = baseRow({
      type: 'Article',
      category: 'Education',
      status: 'Published',
      createdAtMs: new Date('2026-07-15T12:00:00').getTime(),
    });
    expect(matchesFilters(row, base)).toBe(true);
    expect(
      matchesFilters(row, { ...base, contentType: ['Image Gallery'] }),
    ).toBe(false);
    expect(matchesFilters(row, { ...base, category: ['Sports'] })).toBe(false);
    expect(matchesFilters(row, { ...base, status: ['Draft'] })).toBe(false);
    expect(
      matchesFilters(baseRow({ type: 'Article', createdAtMs: 0 }), {
        ...base,
        dateFrom: '2026-07-01',
      }),
    ).toBe(false);
    expect(
      matchesFilters(row, { ...base, dateFrom: '2026-07-20' }),
    ).toBe(false);
    expect(
      matchesFilters(row, { ...base, dateTo: '2026-07-10' }),
    ).toBe(false);
    expect(
      matchesFilters(row, {
        ...base,
        dateFrom: '2026-07-01',
        dateTo: '2026-07-31',
      }),
    ).toBe(true);
  });

  it('returns null edit href for unrecognized row types and renders DeleteIcon', () => {
    expect(
      storyEditHref(baseRow({ type: 'Unknown' as AdminStoryRow['type'] })),
    ).toBeNull();
    const { container } = render(createElement(DeleteIcon, { className: 'del-icon' }));
    expect(container.querySelector('svg.del-icon')).toBeInTheDocument();
  });
});
