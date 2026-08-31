import {

  DEFAULT_AUTHOR_AVATAR_FEMALE_PATH,

  DEFAULT_AUTHOR_AVATAR_MALE_PATH,

} from '@/constants/constants';

import {
  WRITTEN_CATEGORY_IDS,
  stableTagId,
} from '@/lib/mappers/written-story-to-article';

import {
  ensurePostableBlogPayload,
  mapWrittenStoryToCreateBlog,
  mapWrittenStoryToUpdateBlog,
} from '@/lib/mappers/written-story-to-blog';



describe('written-story-to-blog mapper', () => {

  it('maps form + user into CreateBlogPayload (blogs frontend parity)', () => {

    const payload = mapWrittenStoryToCreateBlog({

      title: 'Leadership Prospects',

      bodyHtml: '<p><strong>Body</strong></p>',

      category: 'Youth Leadership',

      tags: ['Leadership', 'Mentorship'],

      authorBioHtml: '<p>Short bio</p>',

      blogCoverImage: '/blogs/blog_images/blog9_1786344136.webp',

      blogStatus: 3,

      authorName: 'Form name ignored',

      authorStateId: 99,

      authorState: 'FORM STATE',

      authorCityId: 999,

      authorCity: 'FORM CITY',

      user: {

        name: 'Aishwarya singh',

        screen_name: 'Aishwarya singh',

        type: 1,

        userId: 67220076,

        my_bharat_id: 'MBP67220076',

        profile_pic: 'https://cdn.example.com/users/42/avatar.jpg?v=1',

        gender: 'Female',

        address: 'sxvhhxvkhsvxsmbxkjsxjvsx',

        address2: 'Near park',

        city: 'LUCKNOW',

        city_id: '745',

        state: 'UTTAR PRADESH',

        state_id: '35',

        country_id: '99',

      },

    });



    expect(payload).toMatchObject({

      blog_title: 'Leadership Prospects',

      blog_status: 3,

      category_id: WRITTEN_CATEGORY_IDS['Youth Leadership'],

      category_name: 'Youth Leadership',

      tag_name: 'Leadership,Mentorship',

      tag_id: `${stableTagId('Leadership')},${stableTagId('Mentorship')}`,

      blog_cover_image: '/blogs/blog_images/blog9_1786344136.webp',

      author_name: 'Aishwarya singh',

      author_user_id: '67220076',

      author_user_mbp_id: 'MBP67220076',

      author_gender: 'Female',

      author_state: 'UTTAR PRADESH',

      author_state_id: '35',

      author_district: 'LUCKNOW',

      author_district_id: '745',

      author_country: '99',

      author_country_id: '99',

      author_img: '/users/42/avatar.jpg',

      is_admin: 0,

    });

    expect(payload).not.toHaveProperty('posted_date');

    expect(payload.author_address).toContain('sxvhhxvkhsvxsmbxkjsxjvsx');

    expect(payload.author_address).toContain('Near park');

    expect(payload.author_address).toContain('LUCKNOW');

    expect(payload.author_address).toContain('UTTAR PRADESH');

    expect(payload.blog_description).toContain('Body');

    expect(payload.author_bio).toContain('Short bio');

  });



  it('uses gender default avatar when profile pic is empty', () => {

    const payload = mapWrittenStoryToCreateBlog({

      title: 'Draft',

      bodyHtml: '',

      category: 'Volunteering',

      authorBioHtml: '',

      blogCoverImage: '',

      blogStatus: 4,

      user: {

        name: 'Sneha',

        screen_name: 'Sneha',

        type: 1,

        userId: 7,

        gender: 'Male',

      },

    });



    expect(payload.blog_status).toBe(4);

    expect(payload.author_name).toBe('Sneha');

    expect(payload.author_img).toBe(DEFAULT_AUTHOR_AVATAR_MALE_PATH);

    expect(payload.author_user_mbp_id).toBe('');

    expect(payload.category_id).toBe(WRITTEN_CATEGORY_IDS.Volunteering);

  });



  it('uses female default avatar for unknown gender', () => {

    const payload = mapWrittenStoryToCreateBlog({

      title: 'T',

      bodyHtml: '',

      category: 'Volunteering',

      authorBioHtml: '',

      blogCoverImage: '',

      blogStatus: 3,

      user: { name: 'X', screen_name: 'X', type: 1, userId: 1 },

    });



    expect(payload.author_img).toBe(DEFAULT_AUTHOR_AVATAR_FEMALE_PATH);

  });

  it('extracts /users path from CDN profile_pic for author_img', () => {
    const cdnUrl =
      'https://cdn-beta.mybharats.in/users/1778169629833_1221158546-clip-60kb.jpg';
    const payload = mapWrittenStoryToCreateBlog({
      title: 'T',
      bodyHtml: '',
      category: 'Volunteering',
      authorBioHtml: '',
      blogCoverImage: '',
      blogStatus: 3,
      user: {
        name: 'Nitin',
        screen_name: 'Nitin',
        type: 1,
        userId: 1,
        profile_pic: cdnUrl,
      },
    });

    expect(payload.author_img).toBe(
      '/users/1778169629833_1221158546-clip-60kb.jpg',
    );
  });

});

describe('mapWrittenStoryToUpdateBlog', () => {
  it('sends update-my-blog fields including state, district, bio, and status 3', () => {
    const payload = mapWrittenStoryToUpdateBlog({
      blogId: '505',
      title: 'demo update from SS blog',
      bodyHtml: '<p>Updated body</p>',
      category: 'Youth Leadership',
      blogCoverImage: '/blogs/blog_images/cover_1786099721.webp',
      authorBioHtml: 'Author bio text',
      authorState: 'UTTAR PRADESH',
      authorDistrict: 'LUCKNOW',
      authorCountry: 'India',
      blogStatus: 3,
      user: {
        name: 'Aishwarya singh',
        screen_name: 'Aishwarya singh',
        type: 1,
        userId: 67220076,
        my_bharat_id: 'MBP67220076',
        city: 'LUCKNOW',
        state: 'UTTAR PRADESH',
      },
    });

    expect(payload).toEqual({
      blog_id: 505,
      blog_title: 'demo update from SS blog',
      blog_description: '<p>Updated body</p>',
      blog_cover_image: '/blogs/blog_images/cover_1786099721.webp',
      category_name: 'Youth Leadership',
      author_country: 'India',
      author_state: 'UTTAR PRADESH',
      author_district: 'LUCKNOW',
      author_bio: 'Author bio text',
      blog_status: 3,
    });
    expect(payload).not.toHaveProperty('author_name');
    expect(payload).not.toHaveProperty('posted_date');
  });

  it('sends blog_status 4 on save as draft', () => {
    const payload = mapWrittenStoryToUpdateBlog({
      blogId: 505,
      title: 'Draft title',
      bodyHtml: '<p>Draft</p>',
      category: 'Volunteering',
      blogCoverImage: '',
      authorBioHtml: 'Bio',
      blogStatus: 4,
      user: {
        name: 'Sneha',
        screen_name: 'Sneha',
        type: 1,
        state: 'DELHI',
        city: 'New Delhi',
      },
    });

    expect(payload.blog_status).toBe(4);
    expect(payload.author_state).toBe('DELHI');
    expect(payload.author_district).toBe('New Delhi');
    expect(payload.author_country).toBe('India');
    expect(payload).not.toHaveProperty('author_name');
    expect(payload).not.toHaveProperty('posted_date');
  });

  it('treats numeric author_country ids as India', () => {
    const payload = mapWrittenStoryToUpdateBlog({
      blogId: 645,
      title: 'To test My blog updateAPI',
      bodyHtml: "This is the blog content. Sonali's blog",
      category: '',
      blogCoverImage: '/blogs/blog_images/favicon_1787652655.webp',
      authorBioHtml: '',
      authorCountry: '99',
      blogStatus: 3,
      user: null,
    });

    expect(payload.author_country).toBe('India');
    expect(payload.category_name).toBe('');
    expect(payload.author_state).toBe('');
    expect(payload.author_district).toBe('');
  });
});

describe('ensurePostableBlogPayload', () => {
  it('fills empty description, category, and cover so post-blog can persist', () => {
    const filled = ensurePostableBlogPayload({
      blog_title: 'Draft only title',
      blog_status: 3,
      blog_description: '',
      category_id: '',
      category_name: '',
      blog_cover_image: '',
    });

    expect(filled.blog_description).toBe('<p></p>');
    expect(filled.category_name).toBe('Volunteering');
    expect(filled.category_id).toBe(WRITTEN_CATEGORY_IDS.Volunteering);
    expect(filled.blog_cover_image).toMatch(/^\/blogs\/blog_images\//);
  });
});

