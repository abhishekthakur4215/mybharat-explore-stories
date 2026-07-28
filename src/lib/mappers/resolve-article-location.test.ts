import { resolveArticleLocation } from '@/lib/mappers/resolve-article-location';

describe('resolveArticleLocation', () => {
  it('prefers API string labels when present', () => {
    expect(
      resolveArticleLocation({
        id: '1',
        title: 'Test',
        author_state: 'Odisha',
        author_district: 'Khordha',
      }),
    ).toEqual({ state: 'Odisha', district: 'Khordha' });
  });

  it('resolves state and district names from master ids', () => {
    expect(
      resolveArticleLocation(
        {
          id: '1',
          title: 'Test',
          author_state_id: 8,
          author_district_id: 193,
        },
        [{ id: 8, name: 'DELHI', lgdcode: 1 }],
        [{ id: 193, name: 'CENTRAL DELHI', state_id: 8, lgdcode: 2 }],
      ),
    ).toEqual({ state: 'Delhi', district: 'Central Delhi' });
  });

  it('falls back to dashes when nothing is available', () => {
    expect(
      resolveArticleLocation({
        id: '1',
        title: 'Test',
      }),
    ).toEqual({ state: '—', district: '—' });
  });
});
