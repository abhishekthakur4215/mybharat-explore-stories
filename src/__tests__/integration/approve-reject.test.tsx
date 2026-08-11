import Cookies from 'js-cookie';
import { rest } from 'msw';

import {
  approveWrittenStory,
  rejectWrittenStory,
} from '@/lib/api/blog-moderation';
import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import { samplePendingRow } from '@/fixtures/moderation';
import { server } from '@/mocks/server';
import type { ModerationSubmissionRow } from '@/types/moderation';

const ARTICLES_API = 'https://api-beta.mybharats.in/api/v1';

const samplePendingArticleRow: ModerationSubmissionRow = {
  id: 'article-101',
  title: 'Pending Article',
  contentType: 'article',
  typeLabel: 'Article',
  submittedBy: 'Aishwarya',
  userType: 'Youth',
  state: 'Delhi',
  district: 'New Delhi',
  dateLabel: '15 Jul 2026',
  dateIso: '2026-07-15',
  queue: 'pending',
  reviewHref: '/review-submission/article/101',
  sourceId: '101',
};

describe('approve / reject integration', () => {
  beforeEach(() => {
    Cookies.set('token', 'mod-token');
  });

  afterEach(() => {
    Cookies.remove('token');
  });

  it('approve path posts blog_status 1 and reject posts 2 with reason', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    server.use(
      rest.post('https://wp.test/update-blog', async (req, res, ctx) => {
        payloads.push((await req.json()) as Record<string, unknown>);
        return res(ctx.json({ status_code: 200, message: 'ok' }));
      }),
    );

    await approveWrittenStory({ blogId: 101, statusChangedBy: 'mod@test' });
    await rejectWrittenStory({
      blogId: 101,
      reason: 'Duplicate content',
      statusChangedBy: 'mod@test',
    });

    expect(payloads[0]).toMatchObject({
      blog_id: 101,
      blog_status: 1,
      status_changed_by: 'mod@test',
    });
    expect(payloads[1]).toMatchObject({
      blog_id: 101,
      blog_status: 2,
      rejection_reason: 'Duplicate content',
    });
  });

  it('applyWrittenModerationAction routes approve vs reject', async () => {
    const calls: number[] = [];
    server.use(
      rest.post('https://wp.test/update-blog', async (req, res, ctx) => {
        const body = (await req.json()) as { blog_status?: number };
        calls.push(body.blog_status ?? -1);
        return res(ctx.json({ status_code: 200 }));
      }),
    );

    await applyWrittenModerationAction({
      row: samplePendingRow,
      action: 'approve',
    });
    await applyWrittenModerationAction({
      row: samplePendingRow,
      action: 'reject',
      reason: 'Not suitable',
    });

    expect(calls).toEqual([1, 2]);
  });

  it('applyWrittenModerationAction routes article approve vs reject', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    server.use(
      rest.post(`${ARTICLES_API}/articles/update-article`, async (req, res, ctx) => {
        payloads.push((await req.json()) as Record<string, unknown>);
        return res(ctx.json({ data: {} }));
      }),
    );

    await applyWrittenModerationAction({
      row: samplePendingArticleRow,
      action: 'approve',
    });
    await applyWrittenModerationAction({
      row: samplePendingArticleRow,
      action: 'reject',
      reason: 'Does not meet content guidelines',
      description: 'Missing author details.',
    });

    expect(payloads[0]).toEqual({
      article_id: 101,
      article_status: 1,
    });
    expect(payloads[1]).toEqual({
      article_id: 101,
      article_status: 2,
      rejection_reason: 'Does not meet content guidelines',
      rejection_description: 'Missing author details.',
    });
  });
});
