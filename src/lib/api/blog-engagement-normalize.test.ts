import {
  normalizeBlogEngagement,
  normalizeBlogLikeMutation,
} from './blog-engagement-normalize';

describe('blog engagement response normalization', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('finds the requested blog in nested envelopes and normalizes aliases', () => {
    expect(
      normalizeBlogEngagement(
        {
          data: JSON.stringify({
            blogs: [
              { blog_id: 8, likes: 1, views: 2 },
              {
                blog_id: '9',
                total_likes: { count: '6.9' },
                total_views: '14.8',
                liked_status: 'yes',
              },
            ],
          }),
        },
        9,
      ),
    ).toEqual({
      blog_id: 9,
      like_count: 6,
      view_count: 14,
      liked_by_me: true,
    });
  });

  it('supports keyed records, nested counts, and false-like values', () => {
    expect(
      normalizeBlogEngagement(
        { data: { 12: { id: 12, like: '3', view: { value: 7 }, isLiked: 'no' } } },
        12,
      ),
    ).toEqual({
      blog_id: 12,
      like_count: 3,
      view_count: 7,
      liked_by_me: false,
    });
  });

  it('returns stable defaults for empty, malformed, and unrelated payloads', () => {
    expect(normalizeBlogEngagement(null, 5)).toEqual({
      blog_id: 5,
      like_count: 0,
      view_count: 0,
      liked_by_me: false,
    });
    expect(normalizeBlogEngagement('not-json', 5)).toEqual({
      blog_id: 5,
      like_count: 0,
      view_count: 0,
      liked_by_me: false,
    });
  });

  it('preserves mutation defaults and omits counts missing from the response', () => {
    expect(normalizeBlogLikeMutation({ success: true }, 18, true)).toEqual({
      blog_id: 18,
      liked_by_me: true,
    });
    expect(
      normalizeBlogLikeMutation(
        { data: { blog_id: '18', blog_likes: -2, blog_views: '4' } },
        18,
        false,
      ),
    ).toEqual({
      blog_id: 18,
      liked_by_me: false,
      like_count: 0,
      view_count: 4,
    });
  });
});
