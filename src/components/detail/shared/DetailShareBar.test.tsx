import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';
import {
  likeArticleBrowser,
  unlikeArticleBrowser,
} from '@/lib/api/articles-engagement-browser';
import { redirectToPlatformRegister } from '@/lib/auth/route-guard';

jest.mock('js-cookie', () => ({
  get: jest.fn(),
}));

jest.mock('@/lib/api/articles-engagement-browser', () => ({
  likeArticleBrowser: jest.fn(),
  unlikeArticleBrowser: jest.fn(),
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
      view_count: 4,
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
      viewCount: 4,
    });
  });

  it('unlikes an article when already liked', async () => {
    const user = userEvent.setup();
    Cookies.get.mockReturnValue('jwt-token');
    mockUnlikeArticle.mockResolvedValue({
      article_id: 13,
      view_count: 4,
      like_count: 1,
      liked_by_me: false,
    });

    render(<DetailShareBar articleId="13" initialLiked />);

    await user.click(screen.getByRole('button', { name: /Unlike article/i }));

    await waitFor(() => {
      expect(mockUnlikeArticle).toHaveBeenCalledWith('13');
    });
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
});
