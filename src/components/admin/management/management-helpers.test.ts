import {
  canEditStoryRow,
  normalizeMyStoriesActionMessage,
  storyEditHref,
} from '@/components/admin/management/management-helpers';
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
});
