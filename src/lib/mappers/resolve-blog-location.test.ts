import type { BlogApiItem } from '@/types/blog';

import { resolveBlogLocation } from './resolve-blog-location';

function blog(overrides: Partial<BlogApiItem> = {}): BlogApiItem {
  return {
    blog_id: 1,
    blog_title: 'Story',
    blog_description: '',
    category_id: 1,
    category_name: '',
    blog_cover_image: '',
    posted_date: '',
    blog_status: 1,
    author_user_id: 1,
    author_user_mbp_id: '',
    author_name: 'Author',
    blog_post_code: 1,
    ...overrides,
  };
}

describe('resolveBlogLocation', () => {
  const states = [{ id: 8, name: 'MAHARASHTRA', lgdcode: 1 }];
  const districts = [{ id: 52, name: 'PUNE', state_id: 8, lgdcode: 2 }];

  it('prefers resolved master IDs and formats their names for display', () => {
    expect(
      resolveBlogLocation(
        blog({
          author_state_id: '8',
          author_city_id: 52,
          state: 'Other State',
          district: 'Other District',
        }),
        states,
        districts,
      ),
    ).toEqual({ state: 'Maharashtra', district: 'Pune' });
  });

  it('falls back to API labels when master IDs do not resolve', () => {
    expect(
      resolveBlogLocation(
        blog({
          author_state_id: 99,
          author_city_id: 88,
          state: '  KARNATAKA ',
          author_district: 'BENGALURU',
        }),
        states,
        districts,
      ),
    ).toEqual({ state: 'Karnataka', district: 'Bengaluru' });
  });

  it('does not infer a location from address or city fields', () => {
    expect(
      resolveBlogLocation(
        blog({
          author_address: 'A street address',
          author_city: 'Unknown City',
          state: '—',
          author_state: '-',
          district: ' ',
        }),
      ),
    ).toEqual({ state: '—', district: '—' });
  });
});
