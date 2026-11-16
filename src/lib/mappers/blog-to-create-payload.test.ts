import { sampleBlogItem } from '@/fixtures/blog';
import type { BlogApiItem } from '@/types/blog';

import {
  existingCoverFileFromBlog,
  mapBlogApiToCreatePayload,
  mapBlogApiToFormPrefill,
} from './blog-to-create-payload';

const fullSourceBlog: BlogApiItem = {
  blog_id: 501,
  blog_title: 'Testing Preview',
  blog_description: '<p>Share your thoughts...</p>',
  category_id: '',
  category_name: 'Testing',
  blog_cover_image: '/blogs/blog_images/blog6_1786097999.webp',
  posted_date: '2026-06-01',
  blog_status: 3,
  author_user_id: '67220295',
  author_user_mbp_id: 'MBP67220295',
  author_name: 'Nitin',
  blog_post_code: 9001,
  author_address: 'SOUTH DELHI, DELHI',
  author_bio: '<p><strong>Share your thoughts...</strong></p>',
  author_city: 'SOUTH DELHI',
  author_city_id: '200',
  author_country: '99',
  author_country_id: '99',
  author_gender: 'Male',
  author_img:
    'https://cdn-beta.mybharats.in/users/1780638496416_Nitin%20Image1.jpeg',
  author_state: 'DELHI',
  author_state_id: '8',
  is_admin: 0,
};

describe('mapBlogApiToCreatePayload', () => {
  it('maps the full post-blog payload fields', () => {
    const payload = mapBlogApiToCreatePayload(fullSourceBlog);
    expect(payload).toEqual({
      blog_title: 'Testing Preview',
      blog_status: 3,
      blog_description: '<p>Share your thoughts...</p>',
      category_id: '',
      category_name: 'Testing',
      blog_cover_image: '/blogs/blog_images/blog6_1786097999.webp',
      author_address: 'SOUTH DELHI, DELHI',
      author_bio: '<p><strong>Share your thoughts...</strong></p>',
      author_district: 'SOUTH DELHI',
      author_district_id: '200',
      author_country: '99',
      author_country_id: '99',
      author_gender: 'Male',
      author_img:
        'https://cdn-beta.mybharats.in/users/1780638496416_Nitin%20Image1.jpeg',
      author_name: 'Nitin',
      author_state: 'DELHI',
      author_state_id: '8',
      author_user_id: '67220295',
      author_user_mbp_id: 'MBP67220295',
      is_admin: 0,
      tag_id: '',
      tag_name: '',
      posted_date: '2026-06-01',
    });
  });

  it('maps CDN state and district when author_* location fields are empty', () => {
    const payload = mapBlogApiToCreatePayload({
      ...fullSourceBlog,
      author_state: '',
      author_state_id: '',
      author_city: '',
      author_city_id: '',
      state: 'UTTAR PRADESH',
      district: 'LUCKNOW',
    });

    expect(payload).toMatchObject({
      author_state: 'UTTAR PRADESH',
      author_district: 'LUCKNOW',
    });
  });

  it('maps blog fields for post-blog from sample fixture', () => {
    const payload = mapBlogApiToCreatePayload(sampleBlogItem);
    expect(payload).toEqual(
      expect.objectContaining({
        blog_title: sampleBlogItem.blog_title,
        blog_status: sampleBlogItem.blog_status,
        blog_description: sampleBlogItem.blog_description,
        category_id: sampleBlogItem.category_id,
        category_name: sampleBlogItem.category_name,
        blog_cover_image: sampleBlogItem.blog_cover_image,
        author_name: sampleBlogItem.author_name,
        author_address: sampleBlogItem.author_address,
      }),
    );
  });

  it('overrides blog_status to 4 for duplicate-as-draft and keeps author fields', () => {
    const payload = mapBlogApiToCreatePayload(fullSourceBlog, {
      blogStatus: 4,
      useTodayPostedDate: true,
    });
    expect(payload.blog_status).toBe(4);
    expect(payload.blog_title).toBe('Testing Preview');
    expect(payload.author_name).toBe('Nitin');
    expect(payload.author_user_mbp_id).toBe('MBP67220295');
    expect(payload.author_country).toBe('99');
    expect(payload.category_id).toBe('');
    expect(payload.is_admin).toBe(0);

    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(payload.posted_date).toBe(expected);
  });
});

describe('mapBlogApiToFormPrefill', () => {
  it('strips HTML from author_bio when prefilling the form', () => {
    const prefill = mapBlogApiToFormPrefill(fullSourceBlog);
    expect(prefill.authorBio).toBe('Share your thoughts...');
  });

  it('maps fetch-blog-details fields into form defaults', () => {
    const prefill = mapBlogApiToFormPrefill(fullSourceBlog);
    expect(prefill).toEqual({
      title: 'Testing Preview',
      bodyHtml: '<p>Share your thoughts...</p>',
      category: 'Testing',
      tags: [],
      authorBio: 'Share your thoughts...',
      authorName: 'Nitin',
      publishDate: '2026-06-01',
      blogCoverImagePath: '/blogs/blog_images/blog6_1786097999.webp',
      authorStateId: 8,
      authorCityId: 200,
      blogStatus: 3,
    });
  });

  it('builds an existing cover chip with preview for edit', () => {
    const cover = existingCoverFileFromBlog(fullSourceBlog);
    expect(cover).toEqual(
      expect.objectContaining({
        name: 'blog6_1786097999.webp',
        sizeLabel: 'Uploaded',
      }),
    );
    expect(cover?.previewUrl).toContain('blog6_1786097999.webp');
  });

  it('returns null cover when blog has no cover image', () => {
    expect(
      existingCoverFileFromBlog({ ...fullSourceBlog, blog_cover_image: '' }),
    ).toBeNull();
  });
});
