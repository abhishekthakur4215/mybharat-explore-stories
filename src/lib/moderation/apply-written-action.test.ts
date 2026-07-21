import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import { samplePendingRow } from '@/fixtures/moderation';

jest.mock('@/lib/api/blog-moderation', () => ({
  approveWrittenStory: jest.fn().mockResolvedValue(undefined),
  rejectWrittenStory: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/lib/api/blog-moderation-config', () => ({
  isBlogWpApiConfigured: jest.fn(),
}));

import {
  approveWrittenStory,
  rejectWrittenStory,
} from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation-config';

describe('applyWrittenModerationAction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('skips API for non-written content', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(true);
    const result = await applyWrittenModerationAction({
      row: { ...samplePendingRow, contentType: 'podcast' },
      action: 'approve',
    });
    expect(result.usedApi).toBe(false);
    expect(approveWrittenStory).not.toHaveBeenCalled();
  });

  it('skips API when WP not configured', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(false);
    const result = await applyWrittenModerationAction({
      row: samplePendingRow,
      action: 'approve',
    });
    expect(result.usedApi).toBe(false);
  });

  it('approves via API', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(true);
    const result = await applyWrittenModerationAction({
      row: samplePendingRow,
      action: 'approve',
      statusChangedBy: 'admin',
    });
    expect(result.usedApi).toBe(true);
    expect(approveWrittenStory).toHaveBeenCalledWith({
      blogId: samplePendingRow.sourceId,
      statusChangedBy: 'admin',
    });
  });

  it('rejects via API with fallback reason', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(true);
    await applyWrittenModerationAction({
      row: samplePendingRow,
      action: 'reject',
      reason: '   ',
    });
    expect(rejectWrittenStory).toHaveBeenCalledWith({
      blogId: samplePendingRow.sourceId,
      reason: 'Rejected',
      statusChangedBy: undefined,
    });
  });
});
