import {
  adminStatusToArticleStatus,
  buildAdminStoryViewHref,
  mapArticleStatusToAdmin,
  mapArticleToAdminStoryRow,
} from './article-to-admin-row';

describe('article-to-admin-row mapper', () => {
  it('maps camelCase article to admin row', () => {
    const row = mapArticleToAdminStoryRow({
      id: 'article-uuid',
      title: 'A Journey',
      status: 'published',
      category: 'Youth Stories',
      authorName: 'Aishwarya',
      publishedAt: '2026-07-17T10:30:00.000Z',
    });

    expect(row).toMatchObject({
      id: 'article-uuid',
      title: 'A Journey',
      type: 'Written Story',
      category: 'Youth Stories',
      createdBy: 'Aishwarya',
      status: 'Published',
      views: '—',
      likes: '—',
    });
    expect(row?.dateCreated).toMatch(/17/);
  });

  it('uses article_id when id is missing so row keys stay unique', () => {
    const row = mapArticleToAdminStoryRow({
      article_id: 42,
      article_title: 'Only numeric id',
      article_status: 3,
      author_name: 'Aishwarya',
      posted_date: '2026-07-30',
    });

    expect(row?.id).toBe('42');
    expect(row?.status).toBe('Submitted');
  });

  it('returns null when both id and article_id are missing', () => {
    expect(
      mapArticleToAdminStoryRow({
        article_title: 'No identity',
      }),
    ).toBeNull();
  });

  it('builds article detail href for written story view action', () => {
    expect(
      buildAdminStoryViewHref({
        id: '42',
        title: 'Demo',
        type: 'Written Story',
        category: 'demo',
        createdBy: 'Aishwarya',
        dateCreated: '30 Jul',
        status: 'Submitted',
        views: '—',
        likes: '—',
      }),
    ).toBe('/articles/42?from=management');
  });

  it('builds podcast detail href from episode slug', () => {
    expect(
      buildAdminStoryViewHref({
        id: 'my-journey',
        title: 'My Journey with MY Bharat',
        type: 'Podcast',
        category: 'Volunteering',
        createdBy: 'MY Bharat',
        dateCreated: '15 July',
        status: 'Published',
        views: '12.4K',
        likes: '3.2K',
      }),
    ).toBe('/podcasts/my-journey?from=management');
  });

  it('maps numeric article statuses', () => {
    expect(mapArticleStatusToAdmin(4)).toBe('Draft');
    expect(mapArticleStatusToAdmin(0)).toBe('Draft');
    expect(mapArticleStatusToAdmin(3)).toBe('Submitted');
    expect(mapArticleStatusToAdmin(1)).toBe('Published');
  });

  it('maps draft filter to article_status 4', () => {
    expect(adminStatusToArticleStatus(['Draft'])).toBe(4);
  });
});
