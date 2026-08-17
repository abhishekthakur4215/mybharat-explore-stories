import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import { samplePendingRow } from '@/fixtures/moderation';

jest.mock('@/lib/api/blog-moderation', () => ({
  approveWrittenStory: jest.fn().mockResolvedValue(undefined),
  rejectWrittenStory: jest.fn().mockResolvedValue(undefined),
  isBlogWpApiConfigured: jest.fn(),
}));

import {
  approveWrittenStory,
  rejectWrittenStory,
  isBlogWpApiConfigured,
} from '@/lib/api/blog-moderation';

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

  it('calls approveWrittenStory when WP API configured', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(true);

    const result = await applyWrittenModerationAction({
      row: samplePendingRow,
      action: 'approve',
      statusChangedBy: 'admin@test',
    });

    expect(result.usedApi).toBe(true);
    expect(approveWrittenStory).toHaveBeenCalledWith({
      blogId: samplePendingRow.sourceId,
      statusChangedBy: 'admin@test',
    });
  });

  it('calls rejectWrittenStory with reason when configured', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(true);

    const result = await applyWrittenModerationAction({
      row: samplePendingRow,
      action: 'reject',
      reason: 'Not suitable',
    });

    expect(result.usedApi).toBe(true);
    expect(rejectWrittenStory).toHaveBeenCalledWith({
      blogId: samplePendingRow.sourceId,
      reason: 'Not suitable',
      statusChangedBy: undefined,
    });
  });

  it('skips API when WP not configured', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(false);

    const result = await applyWrittenModerationAction({
      row: samplePendingRow,
      action: 'approve',
    });

    expect(result.usedApi).toBe(false);
    expect(approveWrittenStory).not.toHaveBeenCalled();
  });
});
