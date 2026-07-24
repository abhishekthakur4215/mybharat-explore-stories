import {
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
    expect(row.dateCreated).toMatch(/17/);
  });

  it('maps numeric article statuses', () => {
    expect(mapArticleStatusToAdmin(4)).toBe('Draft');
    expect(mapArticleStatusToAdmin(0)).toBe('Draft');
    expect(mapArticleStatusToAdmin(3)).toBe('Submitted');
    expect(mapArticleStatusToAdmin(1)).toBe('Published');
  });
});
