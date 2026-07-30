import { rest } from 'msw';

import { server } from '@/mocks/server';

import { createArticle, getArticle, listArticles } from './articles';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-articles-token' : undefined,
  ),
}));

const ARTICLES_API = 'https://api-beta.mybharats.in/api/v1';

const sampleCreatePayload = {
  article_title: 'A Journey of Community Leadership',
  category_id: 10,
  category_name: 'Youth Stories',
  tag_id: 5,
  tag_name: 'leadership',
  article_upload_path: '',
  article_description: '<p>Full article content...</p>',
  article_summary: 'Short description',
  posted_date: '2026-07-17',
  author_user_id: 42,
  author_name: 'Aishwarya Singh',
  author_img: '/uploads/authors/42.jpg',
  author_bio: 'Community volunteer',
  author_type: 'youth',
  author_state_id: 21,
  author_state: 'Odisha',
  author_district_id: 301,
  author_district: 'Khordha',
  article_status: 1,
};

describe('articles API client', () => {
  it('lists articles from the data/meta envelope', async () => {
    const result = await listArticles({ page: 1, offset: 20 });
    expect(result.data).toHaveLength(2);
    expect(result.data.some((item) => /Community Leadership/i.test(item.title ?? ''))).toBe(
      true,
    );
    expect(result.meta.total).toBe(2);
  });

  it('creates an article and returns unwrapped data', async () => {
    const created = await createArticle(sampleCreatePayload);
    expect(created).toMatchObject({
      title: sampleCreatePayload.article_title,
      status: 'published',
    });
  });

  it('gets an article by id', async () => {
    const article = await getArticle('article-uuid');
    expect(article.id).toBe('article-uuid');
    expect(article.title).toBeTruthy();
  });

  it('requires auth token', async () => {
    const cookies = jest.requireMock('js-cookie') as {
      get: jest.Mock;
    };
    cookies.get.mockReturnValueOnce(undefined);

    await expect(listArticles()).rejects.toMatchObject({
      status: 401,
      message: expect.stringMatching(/token is missing/i),
    });
  });

  it('omits empty-string list filters and clamps page size', async () => {
    let captured: Record<string, unknown> | null = null;
    server.use(
      rest.post(`${ARTICLES_API}/articles`, async (req, res, ctx) => {
        captured = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            data: [],
            meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
          }),
        );
      }),
    );

    await listArticles({
      page: 2,
      offset: 500,
      article_title: '',
      category_name: 'Youth Stories',
      author_name: '  ',
    });

    expect(captured).toEqual({
      page: 2,
      offset: 100,
      category_name: 'Youth Stories',
    });
  });

  it('throws on API error responses', async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/post-article`, (_req, res, ctx) =>
        res(
          ctx.status(422),
          ctx.json({
            message: 'Validation failed',
            error_code: 'VALIDATION_ERROR',
          }),
        ),
      ),
    );

    await expect(createArticle(sampleCreatePayload)).rejects.toMatchObject({
      status: 422,
      error_code: 'VALIDATION_ERROR',
      message: 'Validation failed',
    });
  });
});
