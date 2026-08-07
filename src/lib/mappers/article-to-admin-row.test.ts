import {
  adminStatusToArticleStatus,
  applyEngagementToAdminRow,
  buildAdminStoryViewHref,
  formatEngagementCount,
  mapArticleStatusToAdmin,
  mapArticleToAdminStoryRow,
  resolveAdminEngagementId,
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
      type: 'Article',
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
    // Status 3 = moderation pending — editable in My Stories.
    expect(row?.status).toBe('Pending');
  });

  it('prefers article_status over conflicting status string', () => {
    const row = mapArticleToAdminStoryRow({
      article_id: 7,
      article_title: 'Approved',
      article_status: 1,
      status: 'Submitted',
      author_name: 'Aishwarya',
    });

    expect(row?.status).toBe('Published');
  });

  it('returns null when both id and article_id are missing', () => {
    expect(
      mapArticleToAdminStoryRow({
        article_title: 'No identity',
      }),
    ).toBeNull();
  });

  it('builds article detail href for article view action', () => {
    expect(
      buildAdminStoryViewHref({
        id: '42',
        title: 'Demo',
        type: 'Article',
        category: 'demo',
        createdBy: 'Aishwarya',
        dateCreated: '30 Jul',
        status: 'Published',
        views: '—',
        likes: '—',
      }),
    ).toBe('/articles/42?from=management');
  });

  it('builds blog detail href for written story view action', () => {
    expect(
      buildAdminStoryViewHref({
        id: 'written-101',
        title: 'Blog Demo',
        type: 'Written Story',
        category: 'Youth',
        createdBy: 'Aishwarya',
        dateCreated: '25 Jul',
        status: 'Published',
        views: '—',
        likes: '—',
      }),
    ).toBe('/stories/101?from=management');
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
    expect(mapArticleStatusToAdmin(3)).toBe('Pending');
    expect(mapArticleStatusToAdmin(2)).toBe('Rejected');
    expect(mapArticleStatusToAdmin(1)).toBe('Published');
  });

  it('maps draft filter to article_status 4', () => {
    expect(adminStatusToArticleStatus(['Draft'])).toBe(4);
  });

  it('maps pending filter to article_status 3', () => {
    expect(adminStatusToArticleStatus(['Pending'])).toBe(3);
  });

  it('maps rejected filter to article_status 2', () => {
    expect(adminStatusToArticleStatus(['Rejected'])).toBe(2);
  });

  it('maps published filter to article_status 1', () => {
    expect(adminStatusToArticleStatus(['Published'])).toBe(1);
  });

  it('formats engagement counts for table display', () => {
    expect(formatEngagementCount(undefined)).toBe('—');
    expect(formatEngagementCount(0)).toBe('0');
    expect(formatEngagementCount(15)).toBe('15');
    expect(formatEngagementCount(1500)).toBe('1.5K');
    expect(formatEngagementCount(12_400)).toBe('12K');
  });

  it('applies engagement counts onto admin rows', () => {
    const row = mapArticleToAdminStoryRow({
      article_id: 42,
      article_title: 'Demo',
      article_status: 1,
    });
    expect(row?.views).toBe('—');
    expect(row?.articleId).toBe(42);
    expect(
      applyEngagementToAdminRow(row!, {
        view_count: 15,
        like_count: 5,
      }),
    ).toMatchObject({
      views: '15',
      likes: '5',
    });
  });

  it('prefers numeric articleId for engagement API path', () => {
    expect(
      resolveAdminEngagementId({
        id: 'article-uuid',
        articleId: 27,
        title: 'Demo',
        type: 'Written Story',
        category: 'Youth',
        createdBy: 'A',
        dateCreated: '30 Jul',
        status: 'Published',
        views: '—',
        likes: '—',
      }),
    ).toBe('27');
    expect(
      resolveAdminEngagementId({
        id: 'article-uuid',
        title: 'Demo',
        type: 'Written Story',
        category: 'Youth',
        createdBy: 'A',
        dateCreated: '30 Jul',
        status: 'Published',
        views: '—',
        likes: '—',
      }),
    ).toBe('article-uuid');
  });
});

