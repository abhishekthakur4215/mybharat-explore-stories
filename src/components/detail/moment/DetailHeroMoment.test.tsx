import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { listenToYouTubeEmbed } from '@/components/landing/moments/ReelInlinePlayer';
import type { DetailPageContent } from '@/types/detail';

import { DetailHeroMoment } from './DetailHeroMoment';

jest.mock('@/components/landing/moments/ReelInlinePlayer', () => ({
  listenToYouTubeEmbed: jest.fn(),
  useYouTubePlayState: jest.fn(),
}));

const baseContent: DetailPageContent = {
  id: 'reel-1',
  type: 'moment',
  tag: 'Community',
  title: 'Youth community event',
  description: 'A youth-led community event.',
  body: [],
  author: 'Asha',
  location: 'Delhi',
  date: '2026-07-15',
  likes: '0',
  imageSrc: 'https://cdn.test/reel-poster.jpg',
  imageAlt: 'Youth at a community event',
  heroMediaType: 'reel',
  relatedIds: [],
};

describe('DetailHeroMoment', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders poster fallback and a YouTube player after playback starts', async () => {
    const user = userEvent.setup({ delay: null });
    const onPlay = jest.fn();
    const { rerender } = render(
      <DetailHeroMoment
        content={{
          ...baseContent,
          videoSrc: 'https://youtu.be/youth123',
          duration: 'invalid',
        }}
        onPlay={onPlay}
      />,
    );

    expect(
      screen.getByRole('img', { name: 'Youth at a community event' }),
    ).toHaveAttribute('src', 'https://cdn.test/reel-poster.jpg');
    await user.click(
      screen.getByRole('button', { name: 'Play Youth community event' }),
    );

    const frame = screen.getByTitle('Youth community event');
    expect(frame).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/youth123?autoplay=1&rel=0&enablejsapi=1',
    );
    expect(onPlay).toHaveBeenCalledTimes(1);
    fireEvent.load(frame);
    expect(listenToYouTubeEmbed).toHaveBeenCalledWith(
      frame,
      'youth123',
    );

    rerender(
      <DetailHeroMoment
        content={{ ...baseContent, videoSrc: 'https://youtu.be/updated456' }}
        onPlay={onPlay}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Play Youth community event' }),
    ).toBeInTheDocument();
  });

  it('controls uploaded video mute, progress, duration, and play state', async () => {
    const user = userEvent.setup({ delay: null });
    const onPlay = jest.fn();
    render(
      <DetailHeroMoment
        content={{
          ...baseContent,
          videoSrc: 'https://cdn.test/youth.mp4',
          videoType: 'file',
          duration: '125 seconds',
        }}
        onPlay={onPlay}
      />,
    );

    const video = screen.getByLabelText('Youth at a community event') as HTMLVideoElement;
    expect(video).toHaveAttribute('poster', 'https://cdn.test/reel-poster.jpg');
    expect(screen.getByText('0:00 / 2:05')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mute video' }));
    await waitFor(() => expect(video.muted).toBe(true));
    expect(
      screen.getByRole('button', { name: 'Unmute video' }),
    ).toHaveAttribute('aria-pressed', 'true');

    Object.defineProperty(video, 'currentTime', {
      configurable: true,
      value: 31,
    });
    Object.defineProperty(video, 'duration', {
      configurable: true,
      value: 90,
    });
    fireEvent.loadedMetadata(video);
    fireEvent.timeUpdate(video);

    expect(screen.getByText('0:31 / 1:30')).toBeInTheDocument();

    const play = jest.spyOn(video, 'play').mockResolvedValue();
    await user.click(screen.getByRole('button', { name: 'Play Youth community event' }));
    expect(play).toHaveBeenCalledTimes(1);
    fireEvent.play(video);
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Pause Youth community event' }),
    ).toHaveAttribute('aria-pressed', 'true');

    const pause = jest.spyOn(video, 'pause').mockImplementation(() => {});
    Object.defineProperty(video, 'paused', { configurable: true, value: false });
    await user.click(
      screen.getByRole('button', { name: 'Pause Youth community event' }),
    );
    expect(pause).toHaveBeenCalledTimes(1);
    fireEvent.pause(video);
    expect(
      screen.getByRole('button', { name: 'Play Youth community event' }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps the custom player usable when an uploaded video cannot play', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <DetailHeroMoment
        content={{
          ...baseContent,
          imageSrc: '',
          videoSrc: '/videos/youth-video.webm',
        }}
      />,
    );

    const video = screen.getByLabelText('Youth at a community event') as HTMLVideoElement;
    expect(video).toHaveAttribute('preload', 'metadata');
    expect(video).not.toHaveAttribute('poster');
    expect(screen.getByText('0:00 / 0:36')).toBeInTheDocument();

    jest.spyOn(video, 'play').mockRejectedValue(new Error('Playback blocked'));
    await user.click(
      screen.getByRole('button', { name: 'Play Youth community event' }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Play Youth community event' }),
      ).toHaveAttribute('aria-pressed', 'false');
    });
  });
});
