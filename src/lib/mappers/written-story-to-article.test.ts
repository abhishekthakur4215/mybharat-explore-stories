import {
  mapWrittenStoryToCreateArticle,
  stableTagId,
  WRITTEN_AUTHOR_TYPE_API,
  WRITTEN_CATEGORY_IDS,
} from './written-story-to-article';

describe('written-story-to-article mapper', () => {
  it('maps form + user into create payload', () => {
    const payload = mapWrittenStoryToCreateArticle({
      title: 'A Journey',
      shortDescription: 'Short description that is long enough.',
      authorBio: 'Author bio text for the article.',
      bodyHtml: '<p>Body</p>',
      category: 'Youth Leadership',
      tags: ['Leadership', 'Mentorship'],
      publishDate: '2026-07-17',
      authorName: 'Aishwarya',
      authorType: 'youth',
      authorStateId: 21,
      authorState: 'Odisha',
      authorDistrictId: 301,
      authorDistrict: 'Khordha',
      articleStatus: 3,
      user: {
        name: 'Fallback',
        type: 1,
        userId: 42,
        profile_pic: '/uploads/authors/42.jpg',
      },
    });

    expect(payload).toMatchObject({
      article_title: 'A Journey',
      category_id: WRITTEN_CATEGORY_IDS['Youth Leadership'],
      category_name: 'Youth Leadership',
      tags: [
        { id: stableTagId('Leadership'), name: 'Leadership' },
        { id: stableTagId('Mentorship'), name: 'Mentorship' },
      ],
      article_upload_path: '',
      article_status: 3,
      author_user_id: 42,
      author_name: 'Aishwarya',
      author_bio: expect.stringContaining('Author bio text for the article.'),
      author_type: WRITTEN_AUTHOR_TYPE_API.youth,
      author_state_id: 21,
      author_district_id: 301,
    });
    expect(payload).not.toHaveProperty('tenantId');
    expect(payload.author_img).toMatch(/^https?:\/\//);
    expect(payload.posted_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(payload.article_summary).toBe('Short description that is long enough.');
    expect(payload.author_bio).toContain('Author bio text for the article.');
    expect(payload.author_bio).not.toBe(payload.article_summary);
  });

  it('sanitizes rich author bio HTML for articles', () => {
    const payload = mapWrittenStoryToCreateArticle({
      title: 'Title line one\r\nTitle line two',
      shortDescription: 'Summary line one\nSummary line two',
      authorBio: '<p>Bio line one</p><p>Bio <strong>line</strong> two</p>',
      bodyHtml: '<p>Body</p>',
      category: 'Volunteering',
      tags: [],
      authorName: 'Author',
      authorType: 'youth',
      authorStateId: 1,
      authorState: 'Delhi',
      authorDistrictId: 2,
      authorDistrict: 'New Delhi',
      articleStatus: 3,
      user: { name: 'Author', type: 1, userId: 1 },
    });

    expect(payload.article_title).toBe('Title line one Title line two');
    expect(payload.article_summary).toBe('Summary line one\nSummary line two');
    expect(payload.author_bio).toContain('Bio line one');
    expect(payload.author_bio).toContain('Bio');
    expect(payload.author_bio).toMatch(/<(p|strong)\b/i);
  });

  it('forces posted_date to today', () => {
    const now = new Date(2026, 7, 10);
    const payload = mapWrittenStoryToCreateArticle({
      title: 'Dated',
      shortDescription: 'Short description that is long enough.',
      authorBio: '',
      bodyHtml: '<p>Body</p>',
      category: 'Volunteering',
      tags: ['Community'],
      publishDate: '2020-01-01',
      authorName: 'Aishwarya',
      authorType: 'youth',
      authorStateId: 1,
      authorState: 'Delhi',
      authorDistrictId: 2,
      authorDistrict: 'New Delhi',
      articleStatus: 3,
      now,
      user: { name: 'Aishwarya', type: 1, userId: 1 },
    });

    expect(payload.posted_date).toBe('2026-08-10');
  });

  it('uses draft status 4 and falls back to user name', () => {
    const payload = mapWrittenStoryToCreateArticle({
      title: 'Draft',
      shortDescription: 'Short description that is long enough.',
      authorBio: '',
      bodyHtml: '',
      category: 'Volunteering',
      tags: [],
      publishDate: '',
      authorName: '',
      authorType: 'youth',
      authorStateId: 0,
      authorState: '',
      authorDistrictId: 0,
      authorDistrict: '',
      articleStatus: 4,
      user: { name: 'Sneha', type: 1, userId: 7 },
    });

    expect(payload.article_status).toBe(4);
    expect(payload.author_name).toBe('Sneha');
    expect(payload.tags).toEqual([]);
    expect(payload).not.toHaveProperty('tag_id');
    expect(payload).not.toHaveProperty('tag_name');
  });
});
