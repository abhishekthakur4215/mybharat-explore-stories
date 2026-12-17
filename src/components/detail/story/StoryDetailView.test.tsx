import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  getArticleEngagementBrowser,
  recordArticleViewBrowser,
} from '@/lib/api/articles-engagement-client';
import type { DetailPageContent } from '@/types/detail';

import { StoryDetailView } from './StoryDetailView';

let mockSearchParams = new URLSearchParams();
let mockPathname = '/stories/sample-story';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearchParams,
}));

jest.mock('@/components/detail/shared/DetailShareBar', () => ({
  DetailShareBar: ({
    title,
    articleId,
    blogId,
    showLike,
    likeReady,
    onEngagementChange,
  }: {
    title?: string;
    articleId?: string;
    blogId?: string;
    showLike?: boolean;
    likeReady?: boolean;
    onEngagementChange?: (next: {
      likedByMe: boolean;
      likeCount?: number;
      viewCount?: number;
    }) => void;
  }) => (
    <div
      data-testid="story-share-bar"
      data-title={title}
      data-article-id={articleId}
      data-blog-id={blogId}
      data-show-like={String(showLike)}
      data-like-ready={String(likeReady)}
    >
      <button
        type="button"
        onClick={() =>
          onEngagementChange?.({
            likedByMe: true,
            likeCount: 9,
            viewCount: 0,
          })
        }
      >
        Update engagement
      </button>
    </div>
  ),
}));

jest.mock('@/lib/api/articles-engagement-client', () => ({
  getArticleEngagementBrowser: jest.fn(),
  recordArticleViewBrowser: jest.fn(),
}));

const mockGetArticleEngagement = jest.mocked(getArticleEngagementBrowser);
const mockRecordArticleView = jest.mocked(recordArticleViewBrowser);

const baseContent: DetailPageContent = {
  id: 'story-1',
  type: 'story',
  typeLabel: 'Youth Article',
  tag: 'Leadership',
  tags: ['Leadership', 'Community'],
  title: 'A young community leader',
  description: 'A story about community action.',
  body: ['The community started with a shared idea.'],
  bodyBlocks: [
    { type: 'paragraph', text: '<p>The first paragraph is safe.</p>' },
    { type: 'image', src: '/images/body.jpg', alt: 'Volunteers together' },
    { type: 'image', src: ' ', alt: 'Empty image' },
  ],
  summaryTitle: 'The journey',
  author: 'Asha',
  authorBio: 'Asha supports youth-led community projects.',
  authorImageSrc: '/images/asha.jpg',
  location: 'Delhi',
  date: '15 Jul 2026',
  likes: '5',
  views: '10',
  readTime: '3 min read',
  imageSrc: '/images/hero.jpg',
  imageAlt: 'A community leader',
  heroMediaType: 'image',
  relatedIds: [],
};

describe('StoryDetailView', () => {
  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
    mockPathname = '/stories/sample-story';
    mockRecordArticleView.mockReset().mockResolvedValue({
      article_id: 101,
      view_id: 1,
      user_id: 7,
      viewed_at: '2026-07-15T12:00:00Z',
      view_count: 12,
    });
    mockGetArticleEngagement.mockReset().mockResolvedValue({
      article_id: 101,
      like_count: 8,
      view_count: 12,
      liked_by_me: false,
    });
    sessionStorage.clear();
  });

  it('renders story metadata, body blocks, author details, and fallback image states', () => {
    const { container } = render(<StoryDetailView content={baseContent} />);

    expect(
      screen.getByRole('heading', { name: 'A young community leader' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Youth Article')).toBeInTheDocument();
    expect(screen.getByText('Leadership')).toBeInTheDocument();
    expect(screen.getByText('Community')).toBeInTheDocument();
    expect(screen.getByText('A story about community action.')).toBeInTheDocument();
    expect(screen.getByText('The first paragraph is safe.')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Volunteers together' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'A community leader' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Asha' })).toBeInTheDocument();
    expect(
      screen.getByRole('complementary', { name: 'Author' }),
    ).toHaveTextContent('Asha supports youth-led community projects.');
    expect(
      screen.getByRole('link', { name: /Go Back/i }),
    ).toHaveAttribute('href', '/#blog-sample-story');

    fireEvent.error(screen.getByRole('img', { name: 'Volunteers together' }));
    fireEvent.error(screen.getByRole('img', { name: 'Asha' }));
    fireEvent.error(screen.getByRole('img', { name: 'A community leader' }));

    expect(
      screen.queryByRole('img', { name: 'Volunteers together' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('img', { name: 'A community leader' }),
    ).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('records an article view once and reflects engagement updates without losing views', async () => {
    const content = {
      ...baseContent,
      enableArticleEngagement: true,
      engagementArticleId: 'article-101',
      likes: '1.5K',
      views: '2M',
    };
    render(<StoryDetailView content={content} />);

    await waitFor(() => {
      expect(mockRecordArticleView).toHaveBeenCalledWith('article-101');
      expect(mockGetArticleEngagement).toHaveBeenCalledWith('article-101');
    });
    expect(screen.getByText('8 Likes')).toBeInTheDocument();
    expect(screen.getByText('12 Views')).toBeInTheDocument();

    const shareBar = screen.getByTestId('story-share-bar');
    expect(shareBar).toHaveAttribute('data-article-id', 'article-101');
    expect(shareBar).toHaveAttribute('data-show-like', 'true');
    expect(shareBar).toHaveAttribute('data-like-ready', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Update engagement' }));
    expect(screen.getByText('9 Likes')).toBeInTheDocument();
    expect(screen.getByText('12 Views')).toBeInTheDocument();
    expect(mockRecordArticleView).toHaveBeenCalledTimes(1);
  });

  it('hides unpublished management engagement and omits the public share chrome when embedded', () => {
    mockSearchParams = new URLSearchParams('from=management');
    const unpublished = {
      ...baseContent,
      status: 'draft',
      enableArticleEngagement: true,
    };
    const { rerender } = render(<StoryDetailView content={unpublished} />);

    expect(
      screen.queryByRole('link', { name: /Go Back/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('story-share-bar')).toHaveAttribute(
      'data-show-like',
      'false',
    );
    expect(screen.queryByText(/Likes/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Views/)).not.toBeInTheDocument();

    mockSearchParams = new URLSearchParams();
    rerender(<StoryDetailView content={baseContent} embedded />);
    expect(
      screen.queryByRole('link', { name: /Go Back/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Breadcrumb' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('story-share-bar')).not.toBeInTheDocument();
  });
});
