import { rest } from 'msw';

import { sampleBlogItem, samplePendingBlogItem } from '@/fixtures/blog';
import { samplePodcastItem } from '@/fixtures/podcast';
import {
  resolvePodcastAjaxUrl,
  resolvePodcastManagementListUrl,
} from '@/lib/api/podcast-config';

const WP = 'https://wp.test';
const CDN = 'https://cdn.test';
const API = 'https://api.test';
const PODCAST_API = 'https://podcast-api.test';
/** Browser code posts AJAX actions to the same-origin proxy, not to WordPress. */
export const PODCAST_AJAX_URL = resolvePodcastAjaxUrl();
export const PODCAST_LIST_URL = resolvePodcastManagementListUrl();

function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

function resolveMockArticlesApiBase(): string {
  const raw = trimTrailingSlash(
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL?.trim() || 'https://api.test',
  );
  if (/\/api\/v1$/i.test(raw)) return raw;
  return `${raw}/api/v1`;
}

function resolveMockFeaturedApiBase(): string {
  return trimTrailingSlash(
    process.env.NEXT_PUBLIC_STORIES_API_BASE_URL?.trim() || 'https://api.test/api',
  );
}
const FEATURED_API = resolveMockFeaturedApiBase();
const ARTICLES_API = resolveMockArticlesApiBase();
const SEARCH_API = 'https://search-api.test';

const blogListingBody = {
  blogs: [sampleBlogItem, samplePendingBlogItem],
  total: 2,
  pagination: {
    total: 2,
    per_page: 100,
    current_page: 1,
    total_pages: 1,
  },
  generated_at: '2026-07-17T00:00:00Z',
};

const sampleFeaturedBlog = {
  id: 1,
  content_type: 'blog' as const,
  content_id: 101,
  category: 'youth',
  position: 1,
  featured: true,
  from_date: '2026-07-20',
  to_date: '2026-08-20',
  posted_by: '7',
  featured_by: '7',
  approved_at: '2026-07-20 10:00:00',
  created_at: '2026-07-20T00:00:00Z',
  updated_at: '2026-07-20T00:00:00Z',
};

const sampleFeaturedPodcast = {
  ...sampleFeaturedBlog,
  id: 2,
  content_type: 'podcast' as const,
  content_id: 201,
  position: 1,
};

const sampleFeaturedArticle = {
  ...sampleFeaturedBlog,
  id: 3,
  content_type: 'article' as const,
  content_id: 27,
  position: 1,
};

const sampleArticle = {
  id: 'article-uuid',
  article_id: 27,
  tenantId: 'tenant-uuid',
  authorId: 'user-uuid',
  title: 'A Journey of Community Leadership',
  slug: 'a-journey-of-community-leadership',
  summary: 'How a young volunteer transformed a local initiative.',
  content: '<p>This is the complete article body.</p>',
  status: 'published',
  article_status: 1,
  tags: ['youth', 'community', 'leadership'],
  category: 'Youth Stories',
  authorName: 'Aishwarya Singh',
  author_state_id: 8,
  author_district_id: 193,
  author_state: 'DELHI',
  author_district: 'New Delhi',
  publishedAt: '2026-07-17T10:30:00.000Z',
  createdAt: '2026-07-17T10:00:00.000Z',
  updatedAt: '2026-07-17T10:30:00.000Z',
  engagement: {
    view_count: 15,
    like_count: 5,
    liked_by_me: false,
  },
};

const samplePendingArticle = {
  ...sampleArticle,
  id: 'article-pending-uuid',
  article_id: 28,
  title: 'Pending Article From Create Form',
  status: 'pending',
  article_status: 3,
  publishedAt: null,
  createdAt: '2026-07-24T08:00:00.000Z',
  updatedAt: '2026-07-24T08:00:00.000Z',
  engagement: {
    view_count: 3,
    like_count: 1,
    liked_by_me: false,
  },
};

function featuredEnvelope<T>(
  statusCode: number,
  data: T,
  message: string,
) {
  return {
    status_code: statusCode,
    data,
    message,
    request_time: Math.floor(Date.now() / 1000),
    total_execution_time: 0.01,
  };
}


export const handlers = [
  rest.get(
    `${CDN}/blogs/wp-content/uploads/blog_listing.json`,
    (_req, res, ctx) => res(ctx.json(blogListingBody)),
  ),

  rest.post(`${SEARCH_API}/blogs`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as {
      filters?: { id?: number };
    };
    const id = body.filters?.id;
    const blog =
      id === sampleBlogItem.blog_id
        ? sampleBlogItem
        : id === samplePendingBlogItem.blog_id
          ? samplePendingBlogItem
          : null;
    if (!blog || blog.blog_status !== 1) {
      return res(ctx.json({ total: 0, records: [] }));
    }
    return res(
      ctx.json({
        statusCode: 201,
        total: 1,
        records: [{ _source: blog }],
      }),
    );
  }),

  rest.post(`${SEARCH_API}/articles`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as {
      filters?: { article_id?: number };
    };
    const articleId = body.filters?.article_id;
    if (articleId === 27) {
      return res(
        ctx.json({
          statusCode: 200,
          total: 1,
          records: [
            {
              _source: {
                ...sampleArticle,
                article_id: 27,
                article_title: sampleArticle.title,
                title: sampleArticle.title,
              },
            },
          ],
        }),
      );
    }
    return res(
      ctx.json({
        statusCode: 200,
        total: 1,
        records: [
          {
            _source: {
              article_id: 201,
              id: 201,
              article_title: 'The Future of AI in Everyday Life',
              title: 'The Future of AI in Everyday Life',
              short_description:
                'Artificial intelligence is rapidly becoming part of everyday life, changing how we work and learn.',
              article_summary:
                'Artificial intelligence is rapidly becoming part of everyday life, changing how we work and learn.',
              article_description:
                '<p>Full body text of the article on artificial intelligence.</p>',
              category_id: 1,
              category_name: 'Innovation & Entrepreneurship',
              article_cover_image: '/images/story.jpg',
              article_upload_path: '/images/story.jpg',
              posted_date: '2026-08-17',
              published_at: '2026-08-17',
              created_at: '2026-08-17',
              article_status: 1,
              status: 1,
              author_name: 'Aishwarya singh',
              author_state: 'Uttar Pradesh',
              author_state_id: 12,
              author_district: 'Lucknow',
              author_district_id: 145,
            },
          },
        ],
      }),
    );
  }),

  rest.post(`${SEARCH_API}/articles/dropdown/tags`, (_req, res, ctx) => {
    return res(
      ctx.json({
        statusCode: 200,
        data: [{ id: 1, name: 'Technology' }, { id: 2, name: 'Leadership' }],
      }),
    );
  }),

  rest.post(`${SEARCH_API}/articles/dropdown/categories`, (_req, res, ctx) => {
    return res(
      ctx.json({
        statusCode: 200,
        data: [{ id: 1, name: 'Innovation & Entrepreneurship' }],
      }),
    );
  }),

  rest.post(`${SEARCH_API}/reels_list`, (_req, res, ctx) => {
    return res(
      ctx.json({
        statusCode: 200,
        total: 2,
        records: [
          {
            _source: {
              id: 'reel-learning-leading',
              title: 'Learning Today, Leading Tomorrow',
              description:
                'A short reel capturing how youth volunteers turn everyday service into lasting community leadership.',
              category_name: 'Volunteering',
              tags: ['Volunteering', 'Community Outreach'],
              creator_name: 'Sneha Verma',
              creator_state: 'Rajasthan',
              creator_district: 'Jaipur',
              published_at: '2026-10-15T10:00:00Z',
              like_count: 3200,
              view_count: 12400,
              duration_sec: 36,
              thumbnail_url: '/images/journeys/reel-1.jpg',
              video_url: '/videos/reel-1.mp4',
            },
          },
          {
            _source: {
              id: 'reel-designing-future',
              title: 'Designing the Future with Passion',
              description:
                'Young innovators share how creative collaboration helps them design solutions for tomorrow.',
              category_name: 'Events',
              tags: ['Events', 'Youth Leadership'],
              creator_name: 'Arjun Patel',
              creator_state: 'Assam',
              creator_district: 'Bongaigaon',
              published_at: '2026-10-12T10:00:00Z',
              like_count: 3200,
              view_count: 10800,
              duration_sec: 54,
              thumbnail_url: '/images/journeys/reel-2.jpg',
              video_url: '/videos/reel-2.mp4',
            },
          },
        ],
      }),
    );
  }),


  rest.post(`${WP}/fetch-blog-kpi`, (_req, res, ctx) =>
    res(
      ctx.json({
        success: true,
        status_code: 200,
        data: {
          pending: 1,
          approved: 1,
          rejected: 0,
          this_week: { pending: 1, approved: 0, rejected: 0 },
        },
        message: 'Blog KPI fetched successfully',
      }),
    ),
  ),

  rest.post(`${WP}/fetch-blog-list`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as {
      blog_status?: number[];
    };
    const statuses = body.blog_status ?? [];
    const items = statuses.includes(3)
      ? [samplePendingBlogItem]
      : statuses.includes(2)
        ? []
        : [sampleBlogItem];
    return res(
      ctx.json({
        status_code: 200,
        data: { blogs: items, pagination: { total: items.length } },
      }),
    );
  }),

  rest.post(`${WP}/fetch-my-blogs`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as {
      blog_status?: number[];
    };
    const statuses = body.blog_status ?? [];
    const items = statuses.includes(4)
      ? [{ ...samplePendingBlogItem, blog_status: 4 }]
      : statuses.includes(3)
        ? [samplePendingBlogItem]
        : [sampleBlogItem];
    return res(
      ctx.json({
        status_code: 200,
        data: { blogs: items, pagination: { total: items.length } },
      }),
    );
  }),

  rest.post(`${WP}/update-blog`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as {
      blog_id?: number;
      blog_status?: number;
      blog_title?: string;
      blog_description?: string;
    };
    return res(
      ctx.json({
        status_code: 200,
        message: 'Updated',
        data: {
          ...sampleBlogItem,
          blog_id: body.blog_id ?? sampleBlogItem.blog_id,
          blog_status: body.blog_status ?? sampleBlogItem.blog_status,
          blog_title: body.blog_title ?? sampleBlogItem.blog_title,
          blog_description:
            body.blog_description ?? sampleBlogItem.blog_description,
        },
      }),
    );
  }),

  rest.post(`${WP}/update-my-blog`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as {
      blog_id?: number;
      blog_status?: number;
      blog_title?: string;
      blog_description?: string;
    };
    return res(
      ctx.json({
        status_code: 200,
        message: 'Updated',
        data: {
          ...sampleBlogItem,
          blog_id: body.blog_id ?? sampleBlogItem.blog_id,
          blog_status: body.blog_status ?? sampleBlogItem.blog_status,
          blog_title: body.blog_title ?? sampleBlogItem.blog_title,
          blog_description:
            body.blog_description ?? sampleBlogItem.blog_description,
        },
      }),
    );
  }),

  rest.post(`${WP}/fetch-blog-details`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as { blog_id?: number };
    const blog =
      body.blog_id === samplePendingBlogItem.blog_id
        ? samplePendingBlogItem
        : sampleBlogItem;
    return res(
      ctx.json({
        status_code: 200,
        data: blog,
      }),
    );
  }),

  rest.post(`${WP}/fetch-blog-engagement`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as {
      blog_ids?: number[];
      blog_id?: number;
    };
    const blogId = body.blog_ids?.[0] ?? body.blog_id ?? sampleBlogItem.blog_id;
    return res(
      ctx.json({
        success: true,
        status_code: 200,
        data: {
          blog_id: blogId,
          view_count: 15,
          like_count: 5,
          liked_by_me: false,
        },
      }),
    );
  }),

  rest.post(`${WP}/record-blog-view`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as { blog_id?: number };
    const blogId = body.blog_id ?? sampleBlogItem.blog_id;
    return res(
      ctx.status(201),
      ctx.json({
        success: true,
        status_code: 201,
        data: {
          blog_id: blogId,
          view_count: 16,
        },
      }),
    );
  }),

  rest.post(`${WP}/add-blog-like`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as { blog_id?: number };
    const blogId = body.blog_id ?? sampleBlogItem.blog_id;
    return res(
      ctx.status(201),
      ctx.json({
        success: true,
        status_code: 201,
        data: {
          blog_id: blogId,
          like_count: 6,
          liked_by_me: true,
        },
      }),
    );
  }),

  rest.post(`${WP}/remove-blog-like`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as { blog_id?: number };
    const blogId = body.blog_id ?? sampleBlogItem.blog_id;
    return res(
      ctx.json({
        success: true,
        status_code: 200,
        data: {
          blog_id: blogId,
          like_count: 5,
          liked_by_me: false,
        },
      }),
    );
  }),

  rest.post(`${WP}/post-blog`, async (req, res, ctx) => {
    const body = (await req.json().catch(() => ({}))) as {
      blog_title?: string;
      blog_status?: number;
    };
    return res(
      ctx.json({
        status_code: 200,
        message: 'Blog created',
        data: {
          ...sampleBlogItem,
          blog_id: 999,
          blog_title: body.blog_title ?? sampleBlogItem.blog_title,
          blog_status: body.blog_status ?? 4,
        },
      }),
    );
  }),

  rest.get(`${PODCAST_API}/wp-json/mybpm/v1/list-podcasts`, (_req, res, ctx) =>
    res(ctx.json({ podcasts: [samplePodcastItem] })),
  ),

  rest.post(`${PODCAST_API}/wp-json/mybpm/v1/list-podcasts`, (_req, res, ctx) =>
    res(
      ctx.json({
        podcasts: [samplePodcastItem],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      }),
    ),
  ),

  rest.post(PODCAST_LIST_URL, (_req, res, ctx) =>
    res(
      ctx.json({
        podcasts: [samplePodcastItem],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      }),
    ),
  ),

  rest.get(
    `${PODCAST_API}/wp-json/mybpm/v1/get-podcast-detail-seo`,
    (_req, res, ctx) => res(ctx.json({ data: samplePodcastItem })),
  ),

  rest.get(`${PODCAST_API}/wp-json/mybpm/v1/get-podcast`, (_req, res, ctx) =>
    res(ctx.json({ data: samplePodcastItem })),
  ),

  rest.get(
    `${PODCAST_API}/wp-json/mybpm/v1/get-detail-admin`,
    (_req, res, ctx) => res(ctx.json({ data: samplePodcastItem })),
  ),

  rest.post(
    `${PODCAST_API}/wp-json/mybpm/v1/change-podcast-status`,
    (_req, res, ctx) => res(ctx.json({ success: true })),
  ),

  rest.post(`${PODCAST_API}/wp-json/mybpm/v1/delete-post`, (_req, res, ctx) =>
    res(ctx.json({ success: true })),
  ),

  rest.post(`${PODCAST_API}/wp-json/mybmoduleauth/v1/getauth`, (_req, res, ctx) =>
    res(ctx.json({ success: true, status_code: 200 })),
  ),

  rest.post(`${PODCAST_API}/wp-json/mybpm/v1/create-podcast`, (_req, res, ctx) =>
    res(ctx.json({ success: true, data: samplePodcastItem })),
  ),

  rest.post(
    `${PODCAST_API}/wp-json/mybpm/v1/update-podcast`,
    (_req, res, ctx) =>
      res(ctx.json({ success: true, data: samplePodcastItem })),
  ),

  rest.post(
    `${PODCAST_API}/wp-json/mybpm/v1/get-image-presigned-url`,
    (_req, res, ctx) =>
      res(
        ctx.json({
          success: true,
          upload_url: 'https://upload.test/thumb',
          file_url: 'https://cdn.test/thumb.jpg',
        }),
      ),
  ),

  rest.post(PODCAST_AJAX_URL, (_req, res, ctx) =>
    res(
      ctx.set('Content-Type', 'text/html'),
      ctx.body(`
        <div data-vid="abc123" data-slug="bridging-cultures" data-post-id="201"></div>
        <h1 class="episode-title"><a href="/podcasts/bridging-cultures">Bridging Cultures Through Art</a></h1>
        <div class="publish-date">15 July 2026</div>
        <div class="publish_content">An episode about community art. View More</div>
        <div class="views">1,234 Views</div>
      `),
    ),
  ),

  rest.get(`${API}/youth/profile`, (_req, res, ctx) =>
    res(
      ctx.json({
        status: true,
        data: {
          name: 'Test User',
          email: 'test@example.com',
          user_type: 'Youth',
        },
      }),
    ),
  ),

  rest.post(
    `${FEATURED_API}/stories/v1/fetch-featured`,
    async (req, res, ctx) => {
      const body = (await req.json().catch(() => ({}))) as {
        content_type?: string;
        per_page?: number;
        page?: number;
      };
      let items = [sampleFeaturedBlog, sampleFeaturedPodcast, sampleFeaturedArticle];
      if (body.content_type === 'blog') items = [sampleFeaturedBlog];
      if (body.content_type === 'podcast') items = [sampleFeaturedPodcast];
      if (body.content_type === 'article') items = [sampleFeaturedArticle];

      if (body.per_page != null) {
        return res(
          ctx.json(
            featuredEnvelope(
              200,
              {
                items,
                current_page: body.page ?? 1,
                per_page: body.per_page,
                total: items.length,
                last_page: 1,
              },
              'Featured content retrieved successfully',
            ),
          ),
        );
      }

      return res(
        ctx.json(
          featuredEnvelope(200, items, 'Featured content retrieved successfully'),
        ),
      );
    },
  ),

  rest.post(
    `${FEATURED_API}/stories/v1/post-featured`,
    async (req, res, ctx) => {
      const body = (await req.json()) as Record<string, unknown>;
      // Fastify queues the placement (RabbitMQ); no row is returned.
      return res(
        ctx.status(201),
        ctx.json(
          featuredEnvelope(
            201,
            {
              debugging_details: {
                rmq_name: 'Success_Featured_Data_to_ELK_BETA',
                payload: body,
              },
            },
            'Featured content queued successfully',
          ),
        ),
      );
    },
  ),  rest.post(
    `${FEATURED_API}/stories/v1/reorder-featured`,
    async (req, res, ctx) => {
      const body = (await req.json()) as { ordered_ids?: number[] };
      return res(
        ctx.json(
          featuredEnvelope(
            200,
            (body.ordered_ids ?? []).map((id, index) => ({
              ...sampleFeaturedBlog,
              id,
              position: index + 1,
            })),
            'Featured content reordered successfully',
          ),
        ),
      );
    },
  ),

  rest.post(
    `${FEATURED_API}/stories/v1/toggle-featured`,
    async (req, res, ctx) => {
      const body = (await req.json()) as { id?: number; featured?: boolean };
      return res(
        ctx.json(
          featuredEnvelope(
            200,
            {
              ...sampleFeaturedBlog,
              id: body.id ?? 1,
              featured: Boolean(body.featured),
            },
            'Featured content toggled successfully',
          ),
        ),
      );
    },
  ),

  rest.post(`${ARTICLES_API}/articles/post-article`, async (req, res, ctx) => {
    const body = (await req.json()) as Record<string, unknown>;
    return res(
      ctx.status(201),
      ctx.json({
        data: {
          ...sampleArticle,
          title: String(body.article_title ?? sampleArticle.title),
          summary: String(body.article_summary ?? sampleArticle.summary),
          status:
            Number(body.article_status) === 4 ||
            Number(body.article_status) === 0
              ? 'draft'
              : Number(body.article_status) === 3
                ? 'pending'
                : 'published',
        },
      }),
    );
  }),

  rest.post(`${ARTICLES_API}/articles/fetch-article-kpi`, (_req, res, ctx) =>
    res(
      ctx.json({
        success: true,
        status_code: 200,
        data: {
          pending: 1,
          approved: 1,
          rejected: 0,
          this_week: { pending: 0, approved: 1, rejected: 0 },
        },
        message: 'Article KPI fetched successfully',
      }),
    ),
  ),

  rest.post(`${ARTICLES_API}/articles`, async (req, res, ctx) => {
    const body = (await req.json()) as Record<string, unknown>;
    const statusFilter =
      body.article_status !== undefined && body.article_status !== null
        ? Number(body.article_status)
        : undefined;
    const all = [samplePendingArticle, sampleArticle];
    const filtered =
      statusFilter === undefined || Number.isNaN(statusFilter)
        ? all
        : all.filter((item) => Number(item.article_status) === statusFilter);

    return res(
      ctx.json({
        data: filtered,
        meta: {
          page: 1,
          limit: 20,
          total: filtered.length,
          totalPages: 1,
        },
      }),
    );
  }),

  rest.post(`${ARTICLES_API}/articles/my-articles`, async (req, res, ctx) => {
    const body = (await req.json()) as Record<string, unknown>;
    const statusFilter =
      body.article_status !== undefined && body.article_status !== null
        ? Number(body.article_status)
        : undefined;
    const categoryFilter =
      typeof body.category_name === 'string' ? body.category_name : undefined;
    const all = [samplePendingArticle, sampleArticle].map(
      ({ engagement: _engagement, ...item }) => item,
    );
    let filtered = all;
    if (statusFilter !== undefined && !Number.isNaN(statusFilter)) {
      filtered = filtered.filter(
        (item) => Number(item.article_status) === statusFilter,
      );
    }
    if (categoryFilter) {
      filtered = filtered.filter(
        (item) => item.category === categoryFilter,
      );
    }

    return res(
      ctx.json({
        data: filtered,
        meta: {
          page: 1,
          limit: 20,
          total: filtered.length,
          totalPages: 1,
        },
      }),
    );
  }),

  rest.post(`${ARTICLES_API}/articles/fetch-article`, async (req, res, ctx) => {
    const body = (await req.json()) as { article_id?: number };
    return res(
      ctx.json({
        ...sampleArticle,
        id: String(body.article_id ?? sampleArticle.id),
        article_id: body.article_id ?? sampleArticle.article_id,
      }),
    );
  }),

  rest.post(`${ARTICLES_API}/articles/update-article`, async (req, res, ctx) => {
    const body = (await req.json()) as Record<string, unknown>;
    return res(
      ctx.json({
        data: {
          ...sampleArticle,
          id: String(body.article_id ?? sampleArticle.id),
          title: String(body.article_title ?? sampleArticle.title),
          summary: String(body.article_summary ?? sampleArticle.summary),
          content: String(
            body.article_description ?? sampleArticle.content,
          ),
          article_status: Number(body.article_status ?? sampleArticle.article_status),
          status:
            Number(body.article_status) === 4 ||
            Number(body.article_status) === 0
              ? 'draft'
              : Number(body.article_status) === 3
                ? 'pending'
                : 'published',
        },
      }),
    );
  }),

  rest.post(`${ARTICLES_API}/articles/fetch-article-engagement`, async (req, res, ctx) => {
    const body = (await req.json()) as { article_id?: number };
    const articleId = body.article_id ?? sampleArticle.article_id;
    return res(
      ctx.json({
        article_id: articleId,
        view_count: articleId === samplePendingArticle.article_id ? 3 : 15,
        like_count: articleId === samplePendingArticle.article_id ? 1 : 5,
        liked_by_me: false,
      }),
    );
  }),

  rest.post(`${ARTICLES_API}/articles/like-article`, async (req, res, ctx) => {
    const body = (await req.json()) as { article_id?: number };
    const articleId = body.article_id ?? sampleArticle.article_id;
    return res(
      ctx.status(201),
      ctx.json({
        article_id: articleId,
        user_id: 10,
        created_at: '2026-08-04T07:30:00.000Z',
        like_count: 6,
        liked_by_me: true,
      }),
    );
  }),

  rest.post(`${ARTICLES_API}/articles/unlike-article`, async (req, res, ctx) => {
    const body = (await req.json()) as { article_id?: number };
    const articleId = body.article_id ?? sampleArticle.article_id;
    return res(
      ctx.json({
        article_id: articleId,
        like_count: 5,
        liked_by_me: false,
      }),
    );
  }),

  rest.post(`${ARTICLES_API}/articles/record-article-view`, async (req, res, ctx) => {
    const body = (await req.json()) as { article_id?: number };
    const articleId = body.article_id ?? sampleArticle.article_id;
    return res(
      ctx.status(201),
      ctx.json({
        article_id: articleId,
        view_id: 42,
        user_id: 0,
        viewed_at: '2026-08-04T07:30:00.000Z',
        view_count: 16,
      }),
    );
  }),
];

export const errorHandlers = {
  unauthorized: rest.get(`${API}/youth/profile`, (_req, res, ctx) =>
    res(ctx.status(401), ctx.json({ message: 'Unauthorized' })),
  ),
  serverError: rest.get(
    `${CDN}/blogs/wp-content/uploads/blog_listing.json`,
    (_req, res, ctx) =>
      res(ctx.status(500), ctx.json({ message: 'Server error' })),
  ),
  notFound: rest.get(
    `${CDN}/blogs/wp-content/uploads/blog_listing.json`,
    (_req, res, ctx) =>
      res(ctx.status(404), ctx.json({ message: 'Not found' })),
  ),
  empty: rest.get(
    `${CDN}/blogs/wp-content/uploads/blog_listing.json`,
    (_req, res, ctx) =>
      res(
        ctx.json({
          blogs: [],
          total: 0,
          pagination: {
            total: 0,
            per_page: 100,
            current_page: 1,
            total_pages: 0,
          },
          generated_at: '2026-07-17T00:00:00Z',
        }),
      ),
  ),
  networkError: rest.get(
    `${CDN}/blogs/wp-content/uploads/blog_listing.json`,
    (_req, res) => res.networkError('Failed to connect'),
  ),
};
