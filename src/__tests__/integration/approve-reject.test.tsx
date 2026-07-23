import Cookies from 'js-cookie';
import { rest } from 'msw';

import {
  approveWrittenStory,
  rejectWrittenStory,
} from '@/lib/api/blog-moderation';
import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import { samplePendingRow } from '@/fixtures/moderation';
import { server } from '@/mocks/server';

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
});
