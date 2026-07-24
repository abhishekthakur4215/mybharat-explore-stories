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
      bodyHtml: '<p>Body</p>',
      category: 'Leadership',
      tags: ['leadership', 'youth'],
      publishDate: '2026-07-17',
      authorName: 'Aishwarya',
      authorType: 'Youth Leader',
      authorStateId: 21,
      authorState: 'Odisha',
      authorDistrictId: 301,
      authorDistrict: 'Khordha',
      articleStatus: 1,
      user: {
        name: 'Fallback',
        type: 1,
        userId: 42,
        profile_pic: '/uploads/authors/42.jpg',
      },
    });

    expect(payload).toMatchObject({
      article_title: 'A Journey',
      category_id: WRITTEN_CATEGORY_IDS.Leadership,
      category_name: 'Leadership',
      tag_id: stableTagId('leadership'),
      tag_name: 'leadership',
      article_upload_path: '',
      article_status: 1,
      author_user_id: 42,
      author_name: 'Aishwarya',
      author_img: '/uploads/authors/42.jpg',
      author_type: WRITTEN_AUTHOR_TYPE_API['Youth Leader'],
      author_state_id: 21,
      author_district_id: 301,
    });
  });

  it('uses draft status 0 and falls back to user name', () => {
    const payload = mapWrittenStoryToCreateArticle({
      title: 'Draft',
      shortDescription: 'Short description that is long enough.',
      bodyHtml: '',
      category: 'Volunteering',
      tags: [],
      publishDate: '',
      authorName: '',
      authorType: 'MY Bharat Volunteer',
      authorStateId: 0,
      authorState: '',
      authorDistrictId: 0,
      authorDistrict: '',
      articleStatus: 0,
      user: { name: 'Sneha', type: 1, userId: 7 },
    });

    expect(payload.article_status).toBe(0);
    expect(payload.author_name).toBe('Sneha');
    expect(payload.tag_id).toBe(0);
    expect(payload.tag_name).toBe('');
  });
});
