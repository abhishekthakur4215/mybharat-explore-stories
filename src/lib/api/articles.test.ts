import { rest } from "msw";

import { encodeArticleIdParam } from "@/lib/id-crypto";
import { server } from "@/mocks/server";

import {
  createArticle,
  fetchArticleDetailFromManagementInBrowser,
  fetchMyArticles,
  getArticle,
  getArticleDetailContent,
  getArticleEngagement,
  isPubliclyPublishedArticle,
  likeArticle,
  listArticles,
  listPublishedArticlesPage,
  recordArticleView,
  unlikeArticle,
  updateArticle,
} from "./articles";

jest.mock("js-cookie", () => ({
  get: jest.fn((key: string) =>
    key === "token" ? "test-articles-token" : undefined,
  ),
}));

const ARTICLES_API = 'https://api.test/api/v1';
const SEARCH_API = 'https://search-api.test';

const sampleCreatePayload = {
  article_title: "A Journey of Community Leadership",
  category_id: 10,
  category_name: "Youth Stories",
  tags: [{ id: 5, name: "leadership" }],
  tag_id: 5,
  tag_name: "leadership",
  article_upload_path: "",
  article_description: "<p>Full article content...</p>",
  article_summary: "Short description",
  posted_date: "2026-07-17",
  author_user_id: 42,
  author_name: "Aishwarya Singh",
  author_img: "/uploads/authors/42.jpg",
  author_bio: "Community volunteer",
  author_type: "youth",
  author_state_id: 21,
  author_state: "Odisha",
  author_district_id: 301,
  author_district: "Khordha",
  article_status: 1,
};

describe("articles API client", () => {
  it("lists my articles via POST", async () => {
    let captured: Record<string, unknown> | null = null;
    server.use(
      rest.post(
        `${ARTICLES_API}/articles/my-articles`,
        async (req, res, ctx) => {
          captured = (await req.json()) as Record<string, unknown>;
          return res(
            ctx.json({
              data: [
                {
                  id: "article-uuid",
                  title: "A Journey of Community Leadership",
                  article_status: 1,
                },
                {
                  id: "article-uuid-2",
                  title: "Another Story",
                  article_status: 3,
                },
              ],
              meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
            }),
          );
        },
      ),
    );

    const result = await fetchMyArticles({ page: 1, offset: 20 });
    expect(captured).toEqual({ page: 1, offset: 20 });
    expect(result.data).toHaveLength(2);
    expect(result.data[0]?.engagement).toBeUndefined();
    expect(result.meta.total).toBe(2);
  });

  it("filters my articles via POST when filter fields are set", async () => {
    let captured: Record<string, unknown> | null = null;
    server.use(
      rest.post(
        `${ARTICLES_API}/articles/my-articles`,
        async (req, res, ctx) => {
          captured = (await req.json()) as Record<string, unknown>;
          return res(
            ctx.json({
              data: [],
              meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
            }),
          );
        },
      ),
    );

    await fetchMyArticles({
      page: 2,
      offset: 20,
      category_name: "Youth Stories",
      article_status: 1,
      from_date: "2026-01-01",
      to_date: "2026-01-31",
    });

    expect(captured).toEqual({
      page: 2,
      offset: 20,
      category_name: "Youth Stories",
      article_status: 1,
      from_date: "2026-01-01",
      to_date: "2026-01-31",
    });
  });

  it("requires auth token for my articles", async () => {
    const cookies = jest.requireMock("js-cookie") as {
      get: jest.Mock;
    };
    cookies.get.mockReturnValueOnce(undefined);

    await expect(fetchMyArticles()).rejects.toMatchObject({
      status: 401,
      message: expect.stringMatching(/token is missing/i),
    });
  });

  it("lists articles from the data/meta envelope", async () => {
    const result = await listArticles({ page: 1, offset: 20 });
    expect(result.data).toHaveLength(2);
    expect(
      result.data.some((item) =>
        /Community Leadership/i.test(item.title ?? ""),
      ),
    ).toBe(true);
    expect(result.meta.total).toBe(2);
  });

  it("creates an article and returns unwrapped data", async () => {
    const created = await createArticle(sampleCreatePayload);
    expect(created).toMatchObject({
      title: sampleCreatePayload.article_title,
      status: "published",
    });
  });

  it("gets an article by id", async () => {
    const article = await getArticle(27);
    expect(article.article_id).toBe(27);
    expect(article.title).toBeTruthy();
  });

  it("updates an article via POST", async () => {
    const updated = await updateArticle(27, {
      ...sampleCreatePayload,
      article_title: "Updated Title",
      article_status: 4,
    });
    expect(updated).toMatchObject({
      title: "Updated Title",
      status: "draft",
    });
  });

  it("requires auth token", async () => {
    const cookies = jest.requireMock("js-cookie") as {
      get: jest.Mock;
    };
    cookies.get.mockReturnValueOnce(undefined);

    await expect(listArticles()).rejects.toMatchObject({
      status: 401,
      message: expect.stringMatching(/token is missing/i),
    });
  });

  it("omits empty-string list filters and clamps page size", async () => {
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
      article_title: "",
      category_name: "Youth Stories",
      author_name: "  ",
    });

    expect(captured).toEqual({
      page: 2,
      offset: 100,
      category_name: "Youth Stories",
    });
  });

  it("throws on API error responses", async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/post-article`, (_req, res, ctx) =>
        res(
          ctx.status(422),
          ctx.json({
            message: "Validation failed",
            error_code: "VALIDATION_ERROR",
          }),
        ),
      ),
    );

    await expect(createArticle(sampleCreatePayload)).rejects.toMatchObject({
      status: 422,
      error_code: "VALIDATION_ERROR",
    });
    await expect(createArticle(sampleCreatePayload)).rejects.toThrow(
      "Validation failed",
    );
  });

  it("does not disclose raw API JSON in validation error messages", async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/post-article`, (_req, res, ctx) =>
        res(
          ctx.status(422),
          ctx.json({
            message: "Validation failed",
            error_code: "VALIDATION_ERROR",
            statusCode: 422,
            path: "/api/v1/articles/post-article",
            internal_trace: "nest-stack-should-not-leak",
          }),
        ),
      ),
    );

    try {
      await createArticle(sampleCreatePayload);
      throw new Error("expected createArticle to reject");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      const message = (error as Error).message;
      expect(message).toBe("Validation failed");
      expect(message).not.toContain("internal_trace");
      expect(message).not.toContain("error_code");
      expect(message).not.toContain("{");
    }
  });

  it("surfaces structured field errors without dumping the full payload", async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/post-article`, (_req, res, ctx) =>
        res(
          ctx.status(422),
          ctx.json({
            message: "Validation failed",
            error_code: "VALIDATION_ERROR",
            errors: {
              article_title: ["Title is required"],
            },
          }),
        ),
      ),
    );

    try {
      await createArticle(sampleCreatePayload);
      throw new Error("expected createArticle to reject");
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain("Validation failed");
      expect(message).toContain("article_title");
      expect(message).toContain("Title is required");
      expect(message).not.toContain("VALIDATION_ERROR");
      expect(message).not.toMatch(/"error_code"/);
    }
  });

  it("gets article engagement counts", async () => {
    const engagement = await getArticleEngagement(27);
    expect(engagement).toMatchObject({
      article_id: 27,
      view_count: 15,
      like_count: 5,
      liked_by_me: false,
    });
  });

  it("likes, unlikes, and records a view", async () => {
    await expect(likeArticle(27)).resolves.toMatchObject({
      article_id: 27,
      user_id: 10,
      like_count: 6,
      liked_by_me: true,
    });
    await expect(unlikeArticle(27)).resolves.toMatchObject({
      article_id: 27,
      like_count: 5,
      liked_by_me: false,
    });
    await expect(recordArticleView(27)).resolves.toMatchObject({
      view_id: 42,
      view_count: 16,
    });
  });

  it("does not invent view_count when like/unlike omit it", async () => {
    const liked = await likeArticle(27);
    const unliked = await unlikeArticle(27);
    expect(liked).not.toHaveProperty("view_count");
    expect(unliked).not.toHaveProperty("view_count");
  });

  it("posts article_id JSON body on like, unlike, view, and engagement", async () => {
    const captured: Record<string, { contentType: string; body: unknown }> = {};

    server.use(
      rest.post(`${ARTICLES_API}/articles/like-article`, async (req, res, ctx) => {
        captured.like = {
          contentType: req.headers.get("content-type") ?? "",
          body: await req.json(),
        };
        return res(
          ctx.status(201),
          ctx.json({
            article_id: 27,
            user_id: 10,
            created_at: "2026-08-04T07:30:00.000Z",
            like_count: 6,
            liked_by_me: true,
          }),
        );
      }),
      rest.post(
        `${ARTICLES_API}/articles/unlike-article`,
        async (req, res, ctx) => {
          captured.unlike = {
            contentType: req.headers.get("content-type") ?? "",
            body: await req.json(),
          };
          return res(
            ctx.json({
              article_id: 27,
              like_count: 5,
              liked_by_me: false,
            }),
          );
        },
      ),
      rest.post(
        `${ARTICLES_API}/articles/record-article-view`,
        async (req, res, ctx) => {
          captured.view = {
            contentType: req.headers.get("content-type") ?? "",
            body: await req.json(),
          };
          return res(
            ctx.status(201),
            ctx.json({
              article_id: 27,
              view_id: 42,
              user_id: 0,
              viewed_at: "2026-08-04T07:30:00.000Z",
              view_count: 16,
            }),
          );
        },
      ),
      rest.post(
        `${ARTICLES_API}/articles/fetch-article-engagement`,
        async (req, res, ctx) => {
          captured.engagement = {
            contentType: req.headers.get("content-type") ?? "",
            body: await req.json(),
          };
          return res(
            ctx.json({
              article_id: 27,
              view_count: 15,
              like_count: 5,
              liked_by_me: false,
            }),
          );
        },
      ),
    );

    await likeArticle(27);
    await unlikeArticle(27);
    await recordArticleView(27);
    await getArticleEngagement(27);

    for (const key of ["like", "unlike", "view", "engagement"] as const) {
      expect(captured[key]?.contentType).toMatch(/application\/json/i);
      expect(captured[key]?.body).toEqual({ article_id: 27 });
    }
  });

  it("surfaces duplicate-like conflicts as 409", async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/like-article`, (_req, res, ctx) =>
        res(ctx.status(409), ctx.json({ message: "Already liked" })),
      ),
    );
    await expect(likeArticle(27)).rejects.toMatchObject({
      status: 409,
      message: "Already liked",
    });
  });

  it("surfaces missing unlike as 404", async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/unlike-article`, (_req, res, ctx) =>
        res(ctx.status(404), ctx.json({ message: "Like not found" })),
      ),
    );
    await expect(unlikeArticle(27)).rejects.toMatchObject({
      status: 404,
      message: "Like not found",
    });
  });

  it("loads article detail from encoded and legacy numeric route ids", async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/fetch-article`, async (req, res, ctx) => {
        const body = (await req.json()) as { article_id?: number };
        if (body.article_id !== 27) {
          return res(ctx.status(404), ctx.json({ message: "Not found" }));
        }
        return res(
          ctx.json({
            data: {
              article_id: 27,
              article_title: "Encoded route article",
              article_description: "<p>Body</p>",
              article_summary: "Summary",
              category_name: "Youth",
            },
          }),
        );
      }),
      rest.post(
        `${SEARCH_API}/articles`,
        (_req, res, ctx) =>
          res(
            ctx.json({
              statusCode: 200,
              total: 1,
              records: [
                {
                  _source: {
                    article_id: 27,
                    article_title: "Encoded route article",
                    article_description: "<p>Body</p>",
                    article_summary: "Summary",
                    category_name: "Youth",
                  },
                },
              ],
            }),
          ),
      ),
      rest.post(
        `${ARTICLES_API}/articles/fetch-article-engagement`,
        (_req, res, ctx) =>
          res(
            ctx.json({
              data: {
                article_id: 27,
                view_count: 1,
                like_count: 0,
                liked_by_me: false,
              },
            }),
          ),
      ),
    );

    const numeric = await getArticleDetailContent("27");
    expect(numeric?.title).toBe("Encoded route article");

    const encoded = await getArticleDetailContent(encodeArticleIdParam(27));
    expect(encoded?.title).toBe("Encoded route article");
  });

  it("loads My Stories article detail via fetch-article with article_id body", async () => {
    let captured: { article_id?: number } | null = null;
    server.use(
      rest.post(`${ARTICLES_API}/articles/fetch-article`, async (req, res, ctx) => {
        captured = (await req.json()) as { article_id?: number };
        if (captured?.article_id !== 178) {
          return res(ctx.status(404), ctx.json({ message: "Not found" }));
        }
        return res(
          ctx.json({
            data: {
              article_id: 178,
              article_title: "Pending article from management",
              article_description: "<p>Body</p>",
              article_summary: "Summary",
              category_name: "Youth",
              article_status: 3,
            },
          }),
        );
      }),
    );

    const detail = await fetchArticleDetailFromManagementInBrowser("178");
    expect(captured).toEqual({ article_id: 178 });
    expect(detail?.title).toBe("Pending article from management");
  });

  it("returns null for My Stories article detail when fetch-article fails", async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/fetch-article`, (_req, res, ctx) =>
        res(ctx.status(403), ctx.json({ message: "Forbidden" })),
      ),
    );

    await expect(
      fetchArticleDetailFromManagementInBrowser("178"),
    ).resolves.toBeNull();
  });

  it("treats only article_status 1 as publicly published", () => {
    expect(isPubliclyPublishedArticle({ article_status: 1 })).toBe(true);
    expect(isPubliclyPublishedArticle({ article_status: 0 })).toBe(false);
    expect(isPubliclyPublishedArticle({ article_status: 2 })).toBe(false);
    expect(isPubliclyPublishedArticle({ status: "published" })).toBe(true);
  });

  it("lists published articles with article_status 1", async () => {
    let captured: { article_status?: number; page?: number; offset?: number } | null =
      null;
    server.use(
      rest.post(`${ARTICLES_API}/articles`, async (req, res, ctx) => {
        captured = (await req.json()) as typeof captured;
        return res(
          ctx.json({
            data: [
              {
                article_id: 49,
                article_title: "Live article",
                article_status: 1,
              },
            ],
            meta: { page: 1, limit: 4, total: 1, totalPages: 1 },
          }),
        );
      }),
    );

    const page = await listPublishedArticlesPage({ page: 1, limit: 4 });
    expect(captured).toEqual({
      page: 1,
      offset: 4,
      article_status: 1,
    });
    expect(page?.data).toHaveLength(1);
  });

  it("hides unpublished articles on the public detail page when signed in", async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles/fetch-article`, async (req, res, ctx) => {
        const body = (await req.json()) as { article_id?: number };
        return res(
          ctx.json({
            data: {
              article_id: body.article_id ?? 49,
              article_title: "Unpublished article",
              article_description: "<p>Body</p>",
              article_status: 0,
            },
          }),
        );
      }),
      rest.post(`${SEARCH_API}/articles`, (_req, res, ctx) =>
        res(
          ctx.json({
            statusCode: 200,
            total: 1,
            records: [
              {
                _source: {
                  article_id: 49,
                  article_title: "Unpublished article",
                  published_at: "2026-09-29T17:33:02.000Z",
                },
              },
            ],
          }),
        ),
      ),
    );

    await expect(
      getArticleDetailContent("49", { token: "test-articles-token" }),
    ).resolves.toBeNull();
  });

  it("loads Journeys articles from the ELK search API, not the DB", async () => {
    let articlesCalls = 0;
    let elkCalls = 0;
    server.use(
      rest.post(`${ARTICLES_API}/articles`, async (_req, res, ctx) => {
        articlesCalls += 1;
        return res(
          ctx.json({
            data: [],
            meta: { page: 1, limit: 4, total: 0, totalPages: 1 },
          }),
        );
      }),
      rest.post(`${SEARCH_API}/articles`, (_req, res, ctx) => {
        elkCalls += 1;
        return res(
          ctx.json({
            total: 1,
            records: [
              {
                _source: {
                  article_id: 10,
                  article_title: "Published only",
                  article_status: 1,
                  published_at: "2026-01-01",
                },
              },
            ],
          }),
        );
      }),
    );

    const { getJourneyArticlePage } = await import("./blogs");
    const page = await getJourneyArticlePage({ page: 1, limit: 4 });
    expect(elkCalls).toBe(1);
    expect(articlesCalls).toBe(0);
    expect(page.items.map((item) => item.title)).toEqual(["Published only"]);
  });

  it("builds the ELK filters object with category id and dates", async () => {
    type CapturedSearchBody = {
      filters?: Record<string, unknown>;
      page?: number;
      limit?: number;
    };
    let capturedBody: CapturedSearchBody | null = null;
    server.use(
      rest.post(`${SEARCH_API}/articles`, async (req, res, ctx) => {
        capturedBody = (await req.json()) as CapturedSearchBody;
        return res(ctx.json({ total: 0, records: [] }));
      }),
    );

    const { getJourneyArticlePage } = await import("./blogs");
    await getJourneyArticlePage({
      page: 1,
      limit: 4,
      category_name: "Youth Leadership",
      from_date: "2026-07-01",
      to_date: "2026-08-31",
    });

<<<<<<< HEAD
    const body = capturedBody as {
      filters?: { category_id?: number[] };
      page?: number;
      limit?: number;
    } | null;
    expect(body).toMatchObject({ page: 1, limit: 4 });
    expect(body?.filters).toMatchObject({
      from_date: "2026-07-01",
      to_date: "2026-08-31",
    });
    expect(Array.isArray(body?.filters?.category_id)).toBe(true);
=======
    expect(capturedBody).not.toBeNull();
    const searchRequest = capturedBody as unknown as CapturedSearchBody;
    expect(searchRequest).toMatchObject({ page: 1, limit: 4 });
    expect(searchRequest.filters).toMatchObject({
      from_date: "2026-07-01",
      to_date: "2026-08-31",
    });
    expect(
      Array.isArray((searchRequest.filters as { category_id?: number[] })?.category_id),
    ).toBe(true);
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
  });
});
