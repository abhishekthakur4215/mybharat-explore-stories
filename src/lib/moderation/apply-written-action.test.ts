import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import { sampleApprovedRow, samplePendingRow } from '@/fixtures/moderation';

jest.mock('@/lib/api/blog-moderation', () => ({
  approveWrittenStory: jest.fn().mockResolvedValue(undefined),
  rejectWrittenStory: jest.fn().mockResolvedValue(undefined),
  unpublishWrittenStory: jest.fn().mockResolvedValue(undefined),
  isBlogWpApiConfigured: jest.fn(),
}));

jest.mock('@/lib/api/articles', () => ({
  approveArticle: jest.fn().mockResolvedValue(undefined),
  rejectArticle: jest.fn().mockResolvedValue(undefined),
  unpublishArticle: jest.fn().mockResolvedValue(undefined),
  isArticlesApiConfigured: jest.fn(),
}));

import {
  approveWrittenStory,
  rejectWrittenStory,
  unpublishWrittenStory,
  isBlogWpApiConfigured,
} from '@/lib/api/blog-moderation';
import {
  approveArticle,
  unpublishArticle,
  isArticlesApiConfigured,
} from '@/lib/api/articles';

describe('applyWrittenModerationAction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (isArticlesApiConfigured as jest.Mock).mockReturnValue(false);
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

  it('publishes and unpublishes a blog via update-blog statuses', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(true);

    await applyWrittenModerationAction({
      row: sampleApprovedRow,
      action: 'publish',
      statusChangedBy: 'admin@test',
    });
    await applyWrittenModerationAction({
      row: sampleApprovedRow,
      action: 'unpublish',
      statusChangedBy: 'admin@test',
    });

    expect(approveWrittenStory).toHaveBeenCalledWith({
      blogId: sampleApprovedRow.sourceId,
      statusChangedBy: 'admin@test',
    });
    expect(unpublishWrittenStory).toHaveBeenCalledWith({
      blogId: sampleApprovedRow.sourceId,
      statusChangedBy: 'admin@test',
    });
  });

  it('publishes and unpublishes an article via update-article statuses', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(false);
    (isArticlesApiConfigured as jest.Mock).mockReturnValue(true);
    const articleRow = {
      ...sampleApprovedRow,
      id: 'article-102',
      contentType: 'article' as const,
      sourceId: '102',
    };

    await applyWrittenModerationAction({
      row: articleRow,
      action: 'publish',
    });
    await applyWrittenModerationAction({
      row: articleRow,
      action: 'unpublish',
    });

    expect(approveArticle).toHaveBeenCalledWith({ articleId: '102' });
    expect(unpublishArticle).toHaveBeenCalledWith({ articleId: '102' });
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
