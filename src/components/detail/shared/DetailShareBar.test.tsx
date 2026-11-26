import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';
import {
  getArticleEngagementBrowser,
  likeArticleBrowser,
  unlikeArticleBrowser,
} from '@/lib/api/articles-engagement-client';
import {
  addBlogLikeBrowser,
  getBlogEngagementBrowser,
  removeBlogLikeBrowser,
} from '@/lib/api/blog-engagement-client';
import { redirectToPlatformRegister } from '@/lib/auth/route-guard';

jest.mock('js-cookie', () => ({
  get: jest.fn(),
}));

jest.mock('@/lib/api/articles-engagement-client', () => ({
  likeArticleBrowser: jest.fn(),
  unlikeArticleBrowser: jest.fn(),
  getArticleEngagementBrowser: jest.fn(),
}));

jest.mock('@/lib/api/blog-engagement-client', () => ({
  addBlogLikeBrowser: jest.fn(),
  removeBlogLikeBrowser: jest.fn(),
  getBlogEngagementBrowser: jest.fn(),
}));

jest.mock('@/lib/api/reels', () => ({
  likeReel: jest.fn(),
  unlikeReel: jest.fn(),
  fetchReelEngagement: jest.fn(),
}));

jest.mock('@/lib/auth/route-guard', () => ({
  redirectToPlatformRegister: jest.fn(),
}));

const Cookies = jest.requireMock('js-cookie') as {
  get: jest.Mock;
};
const mockLikeArticle = likeArticleBrowser as jest.MockedFunction<
  typeof likeArticleBrowser
>;
const mockUnlikeArticle = unlikeArticleBrowser as jest.MockedFunction<
  typeof unlikeArticleBrowser
>;
const mockGetEngagement = getArticleEngagementBrowser as jest.MockedFunction<
  typeof getArticleEngagementBrowser
>;
const mockAddBlogLike = addBlogLikeBrowser as jest.MockedFunction<
  typeof addBlogLikeBrowser
>;
const mockRemoveBlogLike = removeBlogLikeBrowser as jest.MockedFunction<
  typeof removeBlogLikeBrowser
>;
const mockGetBlogEngagement = getBlogEngagementBrowser as jest.MockedFunction<
  typeof getBlogEngagementBrowser
>;
const mockRedirect = redirectToPlatformRegister as jest.MockedFunction<
  typeof redirectToPlatformRegister
>;

describe('DetailShareBar engagement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Cookies.get.mockReturnValue(undefined);
  });

  it('redirects unauthenticated users to platform register', async () => {
    const user = userEvent.setup();
    render(<DetailShareBar articleId="13" />);

    await user.click(screen.getByRole('button', { name: /Like article/i }));

    expect(mockRedirect).toHaveBeenCalledTimes(1);
    expect(mockLikeArticle).not.toHaveBeenCalled();
  });

  it('likes an article when authenticated', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockLikeArticle.mockResolvedValue({
      article_id: 13,
      user_id: 10,
      created_at: '2026-08-04T07:30:00.000Z',
      like_count: 2,
      liked_by_me: true,
    });
    const onEngagementChange = jest.fn();

    render(
      <DetailShareBar
        articleId="13"
        initialLiked={false}
        onEngagementChange={onEngagementChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Like article/i }));

    await waitFor(() => {
      expect(mockLikeArticle).toHaveBeenCalledWith('13');
    });
    expect(onEngagementChange).toHaveBeenCalledWith({
      likedByMe: true,
      likeCount: 2,
    });
  });

  it('likes and unlikes a reel via the reels API', async () => {
    const reels = jest.requireMock('@/lib/api/reels') as {
      likeReel: jest.Mock;
      unlikeReel: jest.Mock;
    };
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    reels.likeReel.mockResolvedValue({
      reel_id: 'r1',
      like_count: 5,
      liked_by_me: true,
    });
    reels.unlikeReel.mockResolvedValue({
      reel_id: 'r1',
      like_count: 4,
      liked_by_me: false,
    });
    const onEngagementChange = jest.fn();

    render(
      <DetailShareBar reelId="r1" onEngagementChange={onEngagementChange} />,
    );

    await user.click(screen.getByRole('button', { name: /^Like reel$/i }));
    await waitFor(() => expect(reels.likeReel).toHaveBeenCalledWith('r1'));
    expect(onEngagementChange).toHaveBeenLastCalledWith({
      likedByMe: true,
      likeCount: 5,
    });

    await user.click(
      await screen.findByRole('button', { name: /^Unlike reel$/i }),
    );
    await waitFor(() => expect(reels.unlikeReel).toHaveBeenCalledWith('r1'));
    expect(onEngagementChange).toHaveBeenLastCalledWith({
      likedByMe: false,
      likeCount: 4,
    });
    expect(mockLikeArticle).not.toHaveBeenCalled();
    expect(mockAddBlogLike).not.toHaveBeenCalled();
  });

  it('unlikes an article when already liked', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockUnlikeArticle.mockResolvedValue({
      article_id: 13,
      like_count: 1,
      liked_by_me: false,
    });

    render(<DetailShareBar articleId="13" initialLiked />);

    await user.click(screen.getByRole('button', { name: /Unlike article/i }));

    await waitFor(() => {
      expect(mockUnlikeArticle).toHaveBeenCalledWith('13');
    });
  });

  it('treats missing unlike 404 as already unliked', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockUnlikeArticle.mockRejectedValue(
      Object.assign(new Error('Not found'), { status: 404 }),
    );
    const onEngagementChange = jest.fn();

    render(
      <DetailShareBar
        articleId="13"
        initialLiked
        onEngagementChange={onEngagementChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Unlike article/i }));

    await waitFor(() => {
      expect(onEngagementChange).toHaveBeenCalledWith({ likedByMe: false });
    });
    expect(screen.getByRole('button', { name: /Like article/i })).toBeTruthy();
  });

  it('treats duplicate like 409 as already liked', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockLikeArticle.mockRejectedValue(
      Object.assign(new Error('Conflict'), { status: 409 }),
    );
    const onEngagementChange = jest.fn();

    render(
      <DetailShareBar
        articleId="13"
        initialLiked={false}
        onEngagementChange={onEngagementChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Like article/i }));

    await waitFor(() => {
      expect(onEngagementChange).toHaveBeenCalledWith({ likedByMe: true });
    });
    expect(screen.getByRole('button', { name: /Unlike article/i })).toBeTruthy();
  });

  it('resyncs from engagement when unlike returns 500 after delete', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockUnlikeArticle.mockRejectedValue(
      Object.assign(new Error('Internal server error'), { status: 500 }),
    );
    mockGetEngagement.mockResolvedValue({
      article_id: 13,
      view_count: 3,
      like_count: 0,
      liked_by_me: false,
    });
    const onEngagementChange = jest.fn();

    render(
      <DetailShareBar
        articleId="13"
        initialLiked
        onEngagementChange={onEngagementChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Unlike article/i }));

    await waitFor(() => {
      expect(mockGetEngagement).toHaveBeenCalledWith('13');
    });
    expect(onEngagementChange).toHaveBeenCalledWith({
      likedByMe: false,
      likeCount: 0,
      viewCount: 3,
    });
    expect(screen.getByRole('button', { name: /Like article/i })).toBeTruthy();
  });

  it('likes a blog when authenticated', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockAddBlogLike.mockResolvedValue({
      blog_id: 515,
      like_count: 6,
      liked_by_me: true,
    });
    const onEngagementChange = jest.fn();

    render(
      <DetailShareBar
        blogId="515"
        initialLiked={false}
        onEngagementChange={onEngagementChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Like story/i }));

    await waitFor(() => {
      expect(mockAddBlogLike).toHaveBeenCalledWith('515');
    });
    expect(mockLikeArticle).not.toHaveBeenCalled();
    expect(onEngagementChange).toHaveBeenCalledWith({
      likedByMe: true,
      likeCount: 6,
    });
  });

  it('unlikes a blog when already liked', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockRemoveBlogLike.mockResolvedValue({
      blog_id: 515,
      like_count: 5,
      liked_by_me: false,
    });

    render(<DetailShareBar blogId="515" initialLiked />);

    await user.click(screen.getByRole('button', { name: /Unlike story/i }));

    await waitFor(() => {
      expect(mockRemoveBlogLike).toHaveBeenCalledWith('515');
    });
  });

  it('resyncs blog engagement when unlike returns 500', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockRemoveBlogLike.mockRejectedValue(
      Object.assign(new Error('Internal server error'), { status: 500 }),
    );
    mockGetBlogEngagement.mockResolvedValue({
      blog_id: 515,
      view_count: 16,
      like_count: 5,
      liked_by_me: false,
    });
    const onEngagementChange = jest.fn();

    render(
      <DetailShareBar
        blogId="515"
        initialLiked
        onEngagementChange={onEngagementChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Unlike story/i }));

    await waitFor(() => {
      expect(mockGetBlogEngagement).toHaveBeenCalledWith('515');
    });
    expect(onEngagementChange).toHaveBeenCalledWith({
      likedByMe: false,
      likeCount: 5,
      viewCount: 16,
    });
  });
});

describe('DetailShareBar social share', () => {
  const originalOpen = window.open;

  beforeEach(() => {
    jest.clearAllMocks();
    window.open = jest.fn();
  });

  afterEach(() => {
    window.open = originalOpen;
  });

  it('opens WhatsApp with title, description, and page URL', async () => {
    const user = userEvent.setup();
    render(
      <DetailShareBar
        title="Bridging Cultures Through Art"
        description="An episode about community art."
        showLike={false}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Share on WhatsApp/i }));

    expect(window.open).toHaveBeenCalled();
    const shareUrl = String((window.open as jest.Mock).mock.calls[0]?.[0] ?? '');
    const decoded = decodeURIComponent(shareUrl);
    expect(shareUrl).toContain('wa.me');
    expect(decoded).toContain('Bridging Cultures Through Art');
    expect(decoded).toContain('An episode about community art.');
    expect(decoded).toMatch(/https?:\/\//);
  });
});
