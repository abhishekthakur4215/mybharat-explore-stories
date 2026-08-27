import {
  existingCoverFileFromArticle,
  mapArticleApiToCreatePayload,
  mapArticleApiToFormPrefill,
} from './article-to-create-payload';
import type { ArticleApiItem } from '@/types/articles';

const sampleItem: ArticleApiItem = {
  id: 'article-uuid',
  article_id: 27,
  title: 'A Journey of Community Leadership',
  summary: 'Short description',
  content: '<p>Story content...</p>',
  category_name: 'Youth Leadership',
  category_id: 4,
  tag_name: 'Leadership',
  tag_id: 5,
  tags: ['Leadership', 'Mentorship'],
  author_name: 'Aishwarya Singh',
  author_user_id: 42,
  author_img: '/uploads/authors/42.jpg',
  author_bio: 'Community volunteer',
  author_type: 'youth',
  author_state_id: 21,
  author_state: 'Odisha',
  author_district_id: 301,
  author_district: 'Khordha',
  article_upload_path: '/uploads/articles/cover.jpg',
  posted_date: '2026-07-20T10:00:00.000Z',
  article_status: 3,
};

describe('article-to-create-payload mapper', () => {
  it('maps API item to create payload', () => {
    const payload = mapArticleApiToCreatePayload(sampleItem);
    expect(payload).toMatchObject({
      article_title: 'A Journey of Community Leadership',
      category_id: 4,
      category_name: 'Youth Leadership',
      tags: [
        { id: expect.any(Number), name: 'Leadership' },
        { id: expect.any(Number), name: 'Mentorship' },
      ],
      article_upload_path: '/uploads/articles/cover.jpg',
      article_description: '<p>Story content...</p>',
      article_summary: 'Short description',
      posted_date: '2026-07-20',
      author_user_id: 42,
      author_name: 'Aishwarya Singh',
      author_type: 'youth',
      author_state_id: 21,
      author_district_id: 301,
      article_status: 3,
    });
  });

  it('overrides article_status for duplicate-as-draft', () => {
    const payload = mapArticleApiToCreatePayload(sampleItem, {
      articleStatus: 4,
    });
    expect(payload.article_status).toBe(4);
  });

  it('uses today for posted_date when duplicating as draft', () => {
    const payload = mapArticleApiToCreatePayload(sampleItem, {
      articleStatus: 4,
      useTodayPostedDate: true,
    });
    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(payload.posted_date).toBe(expected);
    expect(payload.posted_date).not.toBe('2026-07-20');
  });

  it('strips HTML from author_bio when prefilling the form', () => {
    const prefill = mapArticleApiToFormPrefill({
      ...sampleItem,
      author_bio: '<p>Community <strong>volunteer</strong></p>',
    });
    expect(prefill.authorBio).toBe('Community volunteer');
  });

  it('maps API item to form prefill', () => {
    const prefill = mapArticleApiToFormPrefill(sampleItem);
    expect(prefill).toMatchObject({
      title: 'A Journey of Community Leadership',
      shortDescription: 'Short description',
      authorBio: 'Community volunteer',
      bodyHtml: '<p>Story content...</p>',
      category: 'Youth Leadership',
      tags: ['Leadership', 'Mentorship'],
      publishDate: '2026-07-20',
      authorName: 'Aishwarya Singh',
      authorType: 'youth',
      authorStateId: 21,
      authorDistrictId: 301,
      articleUploadPath: '/uploads/articles/cover.jpg',
    });
  });

  it('builds an existing cover chip with preview for edit', () => {
    const cover = existingCoverFileFromArticle({
      ...sampleItem,
      article_upload_path: '/articles/Screenshot20260507162654_1785943111.png',
    });
    expect(cover).toMatchObject({
      name: 'Screenshot20260507162654_1785943111.png',
      sizeLabel: 'Uploaded',
    });
    expect(cover?.previewUrl).toMatch(
      /\/articles\/Screenshot20260507162654_1785943111\.png/,
    );
  });

  it('ignores cover_image and only uses article_upload_path', () => {
    expect(
      mapArticleApiToCreatePayload({
        ...sampleItem,
        article_upload_path: '/articles/real.png',
        article_cover_image: '/blogs/blog_images/other.webp',
      }).article_upload_path,
    ).toBe('/articles/real.png');

    expect(
      existingCoverFileFromArticle({
        ...sampleItem,
        article_upload_path: '',
        article_cover_image: '/blogs/blog_images/other.webp',
      }),
    ).toBeNull();
  });
});
