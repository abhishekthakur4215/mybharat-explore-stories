import {
  listWrittenStoryTagsForCategories,
  listWrittenStoryTagsFromMap,
  parseWrittenStoryCategories,
  getWrittenStoryCategoryTagsMap,
  resetWrittenStoryCategoriesCacheForTests,
} from '@/lib/api/written-story-categories';

jest.mock('@/lib/fetch-with-timeout', () => ({
  fetchWithTimeout: jest.fn(),
}));

const mockFetchWithTimeout = jest.requireMock('@/lib/fetch-with-timeout')
  .fetchWithTimeout as jest.Mock;

describe('written-story-categories', () => {
  beforeEach(() => {
    resetWrittenStoryCategoriesCacheForTests();
    mockFetchWithTimeout.mockReset();
  });
  it('parses CDN-style category → tags JSON', () => {
    const map = parseWrittenStoryCategories({
      version: 1,
      categories: [
        { name: 'Volunteering', tags: ['NYV', 'NSS'] },
        { name: 'Youth Leadership', tags: ['Leadership'] },
      ],
    });

    expect(map).toEqual({
      Volunteering: ['NYV', 'NSS'],
      'Youth Leadership': ['Leadership'],
    });
  });

  it('returns null for empty or invalid payloads', () => {
    expect(parseWrittenStoryCategories(null)).toBeNull();
    expect(parseWrittenStoryCategories({ categories: [] })).toBeNull();
    expect(parseWrittenStoryCategories({ categories: [{ name: '' }] })).toBeNull();
  });

  it('lists unique tags across categories', () => {
    expect(
      listWrittenStoryTagsFromMap({
        Volunteering: ['NYV', 'NSS'],
        'Youth Leadership': ['Leadership', 'NYV'],
      }),
    ).toEqual(['Leadership', 'NSS', 'NYV']);
  });

  it('lists tags only for selected categories', () => {
    expect(
      listWrittenStoryTagsForCategories(
        {
          Volunteering: ['NYV', 'NSS'],
          'Youth Leadership': ['Leadership', 'NYV'],
        },
        ['Youth Leadership'],
      ),
    ).toEqual(['Leadership', 'NYV']);

    expect(
      listWrittenStoryTagsForCategories(
        {
          Volunteering: ['NYV'],
        },
        [],
      ),
    ).toEqual([]);
  });

  it('dedupes CDN fetches via in-memory cache', async () => {
    mockFetchWithTimeout.mockResolvedValue({
      ok: true,
      json: async () => ({
        categories: [{ name: 'Volunteering', tags: ['NYV'] }],
      }),
    });

    const first = await getWrittenStoryCategoryTagsMap();
    const second = await getWrittenStoryCategoryTagsMap();

    expect(first).toEqual({ Volunteering: ['NYV'] });
    expect(second).toEqual(first);
    expect(mockFetchWithTimeout).toHaveBeenCalledTimes(1);
  });
});
