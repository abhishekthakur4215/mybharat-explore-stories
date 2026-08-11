import { mapArticleItemToDetailContent } from './article-to-detail';

describe('article-to-detail mapper', () => {
  it('maps article fields into story detail content', () => {
    const content = mapArticleItemToDetailContent({
      id: 'article-uuid',
      title: 'Defence Minister Rajnath Singh',
      summary: 'Short summary.',
      content: '<p>Full article body.</p>',
      category: 'Youth Stories',
      authorName: 'Aishwarya singh',
      publishedAt: '2026-07-22T10:00:00.000Z',
      author_district: 'LUCKNOW',
      author_state: 'UTTAR PRADESH',
    });

    expect(content).toMatchObject({
      id: 'article-uuid',
      type: 'story',
      typeLabel: 'Written Story',
      tag: 'Youth Stories',
      title: 'Defence Minister Rajnath Singh',
      author: 'Aishwarya singh',
      location: 'LUCKNOW',
      imageSrc: '',
    });
    expect(content?.body[0]).toBe('Full article body.');
  });

  it('uses API cover image when present and skips local fallback', () => {
    const content = mapArticleItemToDetailContent({
      article_id: 51,
      article_title: 'Test Title',
      article_description: '<p>Body</p>',
      article_cover_image: '/blogs/blog_images/cover.webp',
    });

    expect(content?.imageSrc).toMatch(/\/blogs\/blog_images\/cover\.webp$/);
    expect(content?.imageSrc).not.toContain('/images/featured/');
  });

  it('maps snake_case DB fields and numeric article_id', () => {
    const content = mapArticleItemToDetailContent({
      article_id: 42,
      article_title: 'From the database',
      article_description: '<p>Body from article_description.</p>',
      article_summary: 'Summary',
      category_name: 'Leadership',
      author_name: 'Aishwarya singh',
      posted_date: '2026-07-22',
      author_district: 'AIZAWL',
    });

    expect(content).toMatchObject({
      id: '42',
      title: 'From the database',
      tag: 'Leadership',
      location: 'AIZAWL',
    });
    expect(content?.body[0]).toBe('Body from article_description.');
  });

  it('prefers article_description over summary (landing and moderator share this)', () => {
    const content = mapArticleItemToDetailContent({
      article_id: 42,
      article_title: 'Defence Minister Rajnath Singh',
      article_summary: 'Short teaser only.',
      summary: 'Also a short teaser.',
      content: '',
      article_description:
        '<p>Full body from DB that should appear on both detail pages.</p>',
      category_name: 'Leadership',
      author_name: 'Aishwarya singh',
    });

    expect(content?.description).toContain('Full body from DB');
    expect(content?.body[0]).toBe(
      'Full body from DB that should appear on both detail pages.',
    );
    expect(content?.description).not.toContain('Short teaser');
  });

  it('returns null when title is missing', () => {
    expect(mapArticleItemToDetailContent({ id: 'x', title: '  ' })).toBeNull();
  });

  it('maps engagement counts and enables article engagement APIs', () => {
    const content = mapArticleItemToDetailContent({
      article_id: 13,
      article_title: 'Defence Minister Rajnath Singh',
      article_description: '<p>Body</p>',
      engagement: {
        view_count: 15,
        like_count: 5,
        liked_by_me: true,
      },
    });

    expect(content).toMatchObject({
      id: '13',
      typeLabel: 'Written Story',
      likes: '5',
      views: '15',
      likedByMe: true,
      enableArticleEngagement: true,
      engagementArticleId: '13',
    });
  });

  it('shows author_bio when it appears inside a longer article body', () => {
    const bio = 'Basic information required to create the story.';
    const content = mapArticleItemToDetailContent({
      article_id: 85,
      article_title: 'Test article',
      article_description: `<p>${bio} ${bio} ${bio}</p>`,
      article_summary: `${bio}${bio}`,
      author_bio: bio,
      author_name: 'Aishwarya singh',
      author_district: 'LUCKNOW',
    });

    expect(content?.authorBio).toBe(bio);
  });
});
