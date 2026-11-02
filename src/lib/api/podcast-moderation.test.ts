import Cookies from 'js-cookie';
import { rest } from 'msw';

import { samplePodcastItem } from '@/fixtures/podcast';
import { PODCAST_MODERATION_STATUS } from '@/lib/api/podcast-config';
import { resolvePodcastManagementListUrl } from '@/lib/api/podcast-config';
import { PODCAST_AJAX_URL } from '@/mocks/handlers';
import { server } from '@/mocks/server';

import {
  changePodcastModerationStatus,
  fetchPodcastManagementList,
  fetchPodcastModerationDetail,
  fetchPodcastModerationKpi,
  fetchPodcastModerationPage,
  fetchPodcastModerationRows,
  normalizePodcastStatusCountsEnvelope,
} from './podcast-moderation';

describe('podcast-moderation API', () => {
  beforeEach(() => {
    Cookies.set('token', 'podcast-mod-token');
  });

  afterEach(() => {
    Cookies.remove('token');
  });

  it('requires a token', async () => {
    Cookies.remove('token');
    await expect(fetchPodcastModerationRows('pending')).rejects.toThrow(
      /token is missing/i,
    );
  });

  it('loads pending rows from pending status only', async () => {
    server.use(
      rest.post(resolvePodcastManagementListUrl(), async (req, res, ctx) => {
        const body = (await req.json()) as { status?: string };
        const status = body.status;
        if (status === String(PODCAST_MODERATION_STATUS.draft)) {
          return res(ctx.json({ podcasts: [] }));
        }
        const item = {
          ...samplePodcastItem,
          status: status ?? String(PODCAST_MODERATION_STATUS.pending),
          id: `pod-${status}`,
        };
        return res(ctx.json({ podcasts: [item] }));
      }),
    );

    const rows = await fetchPodcastModerationRows('pending');
    expect(Array.isArray(rows)).toBe(true);
    expect(rows.every((row) => row.queue === 'pending')).toBe(true);
  });

  it('does not put WP draft podcasts back into the pending queue', async () => {
    server.use(
      rest.post(resolvePodcastManagementListUrl(), async (req, res, ctx) => {
        const body = (await req.json()) as { status?: string };
        const status = body.status;
        if (status === 'draft') {
          return res(
            ctx.json({
              podcasts: [
                {
                  ...samplePodcastItem,
                  title: 'Rejected draft episode',
                  encoded_id: 'enc-rejected-draft',
                  id: 'enc-rejected-draft',
                  status: 'draft',
                },
              ],
            }),
          );
        }
        if (status === 'inactive') {
          return res(ctx.json({ podcasts: [] }));
        }
        return res(ctx.json({ podcasts: [] }));
      }),
    );

    const rows = await fetchPodcastModerationRows('pending');
    expect(rows.some((row) => row.title === 'Rejected draft episode')).toBe(
      false,
    );
  });

  it('loads approved rows from published and unpublished statuses', async () => {
    const statuses: string[] = [];
    server.use(
      rest.post(resolvePodcastManagementListUrl(), async (req, res, ctx) => {
        const body = (await req.json()) as { status?: string };
        statuses.push(String(body.status ?? ''));
        if (body.status === 'draft') {
          return res(
            ctx.json({
              podcasts: [
                {
                  ...samplePodcastItem,
                  podcast_id: 902,
                  post_id: 902,
                  slug: 'unpublished-ep',
                  encoded_id: 'enc-unpublished',
                  id: 'enc-unpublished',
                  title: 'Unpublished episode',
                  status: 'draft',
                },
              ],
            }),
          );
        }
        return res(
          ctx.json({
            podcasts: [
              {
                ...samplePodcastItem,
                status: 'active',
              },
            ],
          }),
        );
      }),
    );
    const rows = await fetchPodcastModerationRows('approved');
    expect(statuses).toEqual(expect.arrayContaining(['active', 'draft']));
    expect(rows.every((row) => row.queue === 'approved')).toBe(true);
    expect(rows.some((row) => row.published === true)).toBe(true);
    expect(
      rows.some(
        (row) =>
          row.title === 'Unpublished episode' && row.published === false,
      ),
    ).toBe(true);
  });

  it('loads admin detail', async () => {
    const detail = await fetchPodcastModerationDetail('pod-1');
    expect(detail?.content.title).toBeTruthy();
    expect(detail?.meta).toBeTruthy();
  });

  it('changes podcast status and surfaces API failure', async () => {
    const bodies: Array<{ status?: string }> = [];
    server.use(
      rest.post(
        'https://podcast-api.test/wp-json/mybpm/v1/change-podcast-status',
        async (req, res, ctx) => {
          bodies.push((await req.json()) as { status?: string });
          return res(ctx.json({ success: true }));
        },
      ),
    );

    await expect(
      changePodcastModerationStatus({
        postId: '1',
        status: PODCAST_MODERATION_STATUS.published,
      }),
    ).resolves.toBeUndefined();
    await expect(
      changePodcastModerationStatus({
        postId: '1',
        status: PODCAST_MODERATION_STATUS.rejected,
      }),
    ).resolves.toBeUndefined();
    expect(bodies[0]?.status).toBe('active');
    expect(bodies[1]?.status).toBe('draft');

    server.use(
      rest.post(
        'https://podcast-api.test/wp-json/mybpm/v1/change-podcast-status',
        (_req, res, ctx) =>
          res(ctx.json({ success: false, message: 'Cannot change' })),
      ),
    );
    await expect(
      changePodcastModerationStatus({
        postId: '1',
        status: PODCAST_MODERATION_STATUS.pending,
      }),
    ).rejects.toThrow(/Cannot change/);

    server.use(
      rest.post(
        'https://podcast-api.test/wp-json/mybpm/v1/change-podcast-status',
        (_req, res, ctx) =>
          res(ctx.json({ error: 'Invalid status' })),
      ),
    );
    await expect(
      changePodcastModerationStatus({
        postId: '1',
        status: PODCAST_MODERATION_STATUS.rejected,
      }),
    ).rejects.toThrow(/Invalid status/);
  });

  it('throws on HTTP error', async () => {
    server.use(
      rest.post(resolvePodcastManagementListUrl(), (_req, res, ctx) =>
        res(ctx.status(500), ctx.json({ message: 'Boom' })),
      ),
    );
    await expect(fetchPodcastModerationRows('pending')).rejects.toThrow(/Boom/);
  });

  it('falls back to public catalog for approved when signature fails', async () => {
    server.use(
      rest.post(resolvePodcastManagementListUrl(), (_req, res, ctx) =>
        res(
          ctx.status(401),
          ctx.json({ message: 'Signature verification failed' }),
        ),
      ),
      rest.post(PODCAST_AJAX_URL, (_req, res, ctx) =>
        res(
          ctx.set('Content-Type', 'text/html'),
          ctx.body(`
              <div data-vid="abc123" data-slug="bridging-cultures"></div>
              <h1 class="episode-title"><a href="/podcasts/bridging-cultures">Bridging Cultures Through Art</a></h1>
              <div class="publish-date">15 July 2026</div>
              <div class="publish_content">An episode. View More</div>
              <div class="views">1,234 Views</div>
            `),
        ),
      ),
    );

    const rows = await fetchPodcastModerationRows('approved');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]?.title).toMatch(/Bridging Cultures/);
  });

  it('fetchPodcastManagementList POSTs page/offset to same-origin proxy (article parity)', async () => {
    let listCalls = 0;
    server.use(
      rest.post(resolvePodcastManagementListUrl(), async (req, res, ctx) => {
        listCalls += 1;
        const body = (await req.json()) as {
          page?: number;
          offset?: number;
          status?: number;
        };
        expect(body.page).toBe(1);
        expect(body.offset).toBe(10);
        expect(body.status).toBeUndefined();
        return res(
            ctx.json({
              podcasts: [
                {
                  ...samplePodcastItem,
                  slug: 'draft-ep',
                  encoded_id: 'enc-draft',
                  id: 'enc-draft',
                  podcast_id: 301,
                  post_id: 301,
                  title: 'Draft episode',
                  status: String(PODCAST_MODERATION_STATUS.draft),
                },
                {
                  ...samplePodcastItem,
                  slug: 'published-ep',
                  encoded_id: 'enc-published',
                  id: 'enc-published',
                  podcast_id: 302,
                  post_id: 302,
                  title: 'Published episode',
                  status: String(PODCAST_MODERATION_STATUS.published),
                },
              ],
              meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
            }),
          );
      }),
    );

    const result = await fetchPodcastManagementList({ page: 1, pageSize: 10 });
    expect(listCalls).toBe(1);
    expect(result.items).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
  });

  it('loads approved podcasts with one active,draft request', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    server.use(
      rest.post(resolvePodcastManagementListUrl(), async (req, res, ctx) => {
        bodies.push((await req.json()) as Record<string, unknown>);
        return res(
          ctx.json({
            status_code: 200,
            success: true,
            page: 1,
            limit: 10,
            total: 2,
            data: [
              {
                ...samplePodcastItem,
                status: 'active',
              },
              {
                ...samplePodcastItem,
                id: 'pod-draft',
                podcast_id: 902,
                slug: 'unpublished-ep',
                title: 'Unpublished episode',
                status: 'draft',
              },
            ],
          }),
        );
      }),
    );

    const result = await fetchPodcastModerationPage('approved', {
      page: 1,
      pageSize: 10,
    });

    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toEqual({
      page: 1,
      offset: 10,
      status: 'active,draft',
    });
    expect(result.total).toBe(2);
    expect(result.rows.some((row) => row.published === true)).toBe(true);
    expect(
      result.rows.some(
        (row) => row.title === 'Unpublished episode' && row.published === false,
      ),
    ).toBe(true);
  });

  it('loads the pending page with one podcast-list request', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    server.use(
      rest.post(resolvePodcastManagementListUrl(), async (req, res, ctx) => {
        bodies.push((await req.json()) as Record<string, unknown>);
        return res(
          ctx.json({
            status_code: 200,
            success: true,
            page: 1,
            limit: 10,
            total: 20,
            data: Array.from({ length: 10 }, (_, index) => ({
              ...samplePodcastItem,
              id: `pod-${index + 1}`,
              podcast_id: 300 + index,
              slug: `episode-${index + 1}`,
              title: `Episode ${index + 1}`,
              status: 'inactive',
            })),
          }),
        );
      }),
    );

    const result = await fetchPodcastModerationPage('pending', {
      page: 1,
      pageSize: 10,
    });

    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({
      page: 1,
      offset: 10,
      status: 'inactive',
    });
    expect(result.rows).toHaveLength(10);
    expect(result.total).toBe(20);
  });

  it('sends applied moderation filters in the list payload', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    server.use(
      rest.post(resolvePodcastManagementListUrl(), async (req, res, ctx) => {
        bodies.push((await req.json()) as Record<string, unknown>);
        return res(ctx.json({ podcasts: [] }));
      }),
    );

    await fetchPodcastModerationRows('pending', {
      filters: {
        author_name: 'Anita',
        author_user_mbp_id: 'MBP-9',
        author_state: 'Maharashtra',
        author_district: ['Pune', 'Nashik'],
        from_date: '2026-01-01',
        to_date: '2026-01-31',
      },
    });

    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.status).toBe('inactive');
    expect(bodies[0]?.offset).toBe(10);
    expect(bodies.every((body) => body.author_name === 'Anita')).toBe(true);
    expect(bodies.every((body) => body.author_user_mbp_id === 'MBP-9')).toBe(
      true,
    );
    expect(bodies.every((body) => body.author_state === 'Maharashtra')).toBe(
      true,
    );
    expect(
      bodies.every(
        (body) =>
          Array.isArray(body.author_district) &&
          body.author_district.join(',') === 'Pune,Nashik',
      ),
    ).toBe(true);
    expect(bodies.every((body) => body.from_date === '2026-01-01')).toBe(true);
    expect(bodies.every((body) => body.to_date === '2026-01-31')).toBe(true);
  });

  it('fetchPodcastManagementList passes status in POST body when filtered', async () => {
    server.use(
      rest.post(resolvePodcastManagementListUrl(), async (req, res, ctx) => {
        const body = (await req.json()) as {
          page?: number;
          offset?: number;
          status?: number;
        };
        expect(body).toEqual({
          page: 1,
          offset: 10,
          status: 'draft',
        });
        return res(
            ctx.json({
              podcasts: [
                {
                  ...samplePodcastItem,
                  slug: 'draft-only',
                  title: 'Draft Only',
                  status: String(PODCAST_MODERATION_STATUS.draft),
                },
              ],
              total: 1,
            }),
          );
      }),
    );

    const result = await fetchPodcastManagementList({
      page: 1,
      pageSize: 10,
      status: PODCAST_MODERATION_STATUS.draft,
    });
    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(1);
  });

  it('maps the podcast-status-counts envelope to KPI counts', () => {
    const kpi = normalizePodcastStatusCountsEnvelope({
      status_code: 200,
      success: true,
      data: {
        total_count: { approved: 12, rejected: 3, pending: 5, total: 20 },
        this_week_count: {
          approved: 3,
          rejected: 2,
          pending: 4,
          total: 9,
          from: '2026-10-12 00:00:00',
          to: '2026-10-13 15:30:00',
        },
      },
    });

    expect(kpi).toEqual({
      pending: 5,
      approved: 12,
      rejected: 3,
      this_week: { pending: 4, approved: 3, rejected: 2 },
    });
  });

  it('throws when the status-counts envelope reports a non-200 status', () => {
    expect(() =>
      normalizePodcastStatusCountsEnvelope({
        status_code: 500,
        message: 'Server exploded',
      }),
    ).toThrow(/Server exploded/);
  });

  it('fetches podcast moderation KPI over the token-authed GET endpoint', async () => {
    let sentToken: string | null = null;
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/podcast-status-counts',
        (req, res, ctx) => {
          sentToken = req.headers.get('token');
          return res(
            ctx.json({
              status_code: 200,
              success: true,
              data: {
                total_count: { approved: 7, rejected: 1, pending: 2, total: 10 },
                this_week_count: {
                  approved: 1,
                  rejected: 0,
                  pending: 2,
                  total: 3,
                  from: '2026-10-12 00:00:00',
                  to: '2026-10-13 15:30:00',
                },
              },
            }),
          );
        },
      ),
    );

    const kpi = await fetchPodcastModerationKpi();
    expect(sentToken).toBe('podcast-mod-token');
    expect(kpi.pending).toBe(2);
    expect(kpi.approved).toBe(7);
    expect(kpi.rejected).toBe(1);
    expect(kpi.this_week).toEqual({ pending: 2, approved: 1, rejected: 0 });
  });
});
