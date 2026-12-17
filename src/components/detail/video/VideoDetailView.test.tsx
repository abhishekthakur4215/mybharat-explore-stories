import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { VideoDetailView } from '@/components/detail/video/VideoDetailView';
import { JOURNEYS_VIDEOS_HREF } from '@/data/journeys';
import { getVideoDetailById } from '@/lib/video-detail';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('@/contexts/context', () => ({
  useApp: () => ({
    user: null,
    isLogin: false,
    isLoading: false,
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

describe('VideoDetailView', () => {
  it('renders CDN view & like icons, non-hardcoded views (" "), distinct stories, interactive play, and More Videos', async () => {
    const user = userEvent.setup();
    const first = getVideoDetailById('video-1');
    const second = getVideoDetailById('video-2');
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(first!.title).not.toBe(second!.title);
    expect(first!.aboutParagraphs).not.toEqual(second!.aboutParagraphs);
    expect(first!.videoSrc).toBe('https://youtu.be/QZSlDNgi-eQ');
    expect(second!.videoSrc).toBe('https://youtu.be/oLwvq6dZuvE');
    expect(getVideoDetailById('video-3')?.videoSrc).toBe(
      'https://youtu.be/aSOeiaAaCGE',
    );
    expect(getVideoDetailById('video-4')?.videoSrc).toBe(
      'https://youtu.be/qcHD6ilGEZ0',
    );
    expect(
      new Set(
        ['video-1', 'video-2', 'video-3', 'video-4'].map(
          (id) => getVideoDetailById(id)?.videoSrc,
        ),
      ).size,
    ).toBe(4);
    expect(first!.views).toBe(' ');

    render(<VideoDetailView content={first!} />);

    expect(
      screen.getByRole('heading', { level: 1, name: first!.title }),
    ).toBeInTheDocument();
    expect(screen.getByText('36m Watch')).toBeInTheDocument();
    expect(screen.getByText('3.2K Likes')).toBeInTheDocument();
    expect(screen.getByText('Share this Video')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'About The Video' }),
    ).toBeInTheDocument();

    const viewsMeta = screen.getByTestId('video-views-meta');
    expect(
      viewsMeta.querySelector('span[aria-hidden="true"]')?.getAttribute('style'),
    ).toContain('common/view-icon.svg');
    expect(viewsMeta.textContent).toBe(' ');

    const likesMeta = screen.getByTestId('video-likes-meta');
    expect(
      likesMeta.querySelector('span[aria-hidden="true"]')?.getAttribute('style'),
    ).toContain('common/unlike.svg');

    const playButtons = screen.getAllByRole('button', {
      name: `Play ${first!.title}`,
    });
    await user.click(playButtons[0]);
    expect(document.querySelector('iframe')).toHaveAttribute(
      'src',
      expect.stringContaining('https://www.youtube.com/embed/QZSlDNgi-eQ'),
    );

    const moreHeading = screen.getByRole('heading', {
      level: 2,
      name: 'More Videos',
    });
    const moreSection = moreHeading.closest('section');
    expect(moreSection).not.toBeNull();

    expect(
      within(moreSection!).getByRole('link', { name: /View All/i }),
    ).toHaveAttribute('href', JOURNEYS_VIDEOS_HREF);

    const moreLinks = within(moreSection!)
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/videos/'));
    expect(moreLinks).toHaveLength(3);
    expect(
      moreLinks.some((link) => link.getAttribute('href') === '/videos/video-1'),
    ).toBe(false);
    expect(
      new Set(moreLinks.map((link) => link.getAttribute('aria-label'))).size,
    ).toBe(3);
  });

  it('plays direct MP4 video on click when videoSrc is provided', async () => {
    const user = userEvent.setup();
    const playSpy = jest
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockResolvedValue();
    const content = getVideoDetailById('video-1');
    expect(content).not.toBeNull();

    render(
      <VideoDetailView
        content={{ ...content!, videoSrc: 'https://cdn.test/sample.mp4' }}
      />,
    );

    const playButtons = screen.getAllByRole('button', {
      name: `Play ${content!.title}`,
    });
    await user.click(playButtons[0]);
    expect(playSpy).toHaveBeenCalledTimes(1);

    const videoEl = screen.getByLabelText(content!.title);
    videoEl.dispatchEvent(new Event('play'));
    videoEl.dispatchEvent(new Event('pause'));
    playSpy.mockRestore();
  });

  it('toggles image-poster player and advances timer when videoSrc is absent', () => {
    jest.useFakeTimers();
    const { fireEvent, act } = require('@testing-library/react');
    const content = getVideoDetailById('video-1')!;
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <VideoDetailView
        content={{ ...content, videoSrc: '', duration: '1m' }}
      />,
    );

    const controlPlay = screen.getAllByRole('button', {
      name: `Play ${content.title}`,
    })[1]!;
    fireEvent.click(controlPlay);
    act(() => {
      jest.advanceTimersByTime(1100);
    });
    const pauseBtn = screen.getByRole('button', {
      name: `Pause ${content.title}`,
    });
    fireEvent.click(pauseBtn);
    expect(
      screen.getAllByRole('button', { name: `Play ${content.title}` }).length,
    ).toBeGreaterThan(0);

    errSpy.mockRestore();
    jest.useRealTimers();
  });

  it('returns null for an unknown video id', () => {
    expect(getVideoDetailById('unknown-video-id')).toBeNull();
  });
});
