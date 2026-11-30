import { act, fireEvent, render, screen } from '@testing-library/react';

import { MomentReelCard } from '@/components/landing/moments/MomentReelCard';
import type { CommunityMoment } from '@/data/moments';
import { recordReelView } from '@/lib/api/reels';

jest.mock('@/lib/api/reels', () => ({
  recordReelView: jest.fn(() => Promise.resolve({ reel_id: 'r1', view_count: 1 })),
}));

const mockRecordView = recordReelView as jest.Mock;

/** A YouTube state message from the embedded player. */
function youtubeState(frame: HTMLIFrameElement, state: number) {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({ event: 'onStateChange', info: state }),
        source: frame.contentWindow,
      }),
    );
  });
}

const baseMoment: CommunityMoment = {
  id: 'r1',
  tag: 'Sports',
  title: 'Cricket day',
  author: 'Asha',
  location: 'Delhi',
  likes: '0',
  duration: '0s',
  imageSrc: '/x.jpg',
  imageAlt: 'Cricket day',
};

describe('MomentReelCard inline play', () => {
  beforeEach(() => {
    jest
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockImplementation(() => Promise.resolve());
    jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('play button is outside the card link and asks to play', () => {
    const onPlayingChange = jest.fn();
    render(
      <MomentReelCard
        moment={{ ...baseMoment, videoSrc: 'https://cdn.test/reels/reel_videos/a.mp4' }}
        href="/moments/r1"
        onPlayingChange={onPlayingChange}
      />,
    );

    const play = screen.getByRole('button', { name: 'Play Cricket day' });
    // Not inside the link, so clicking it never opens the detail page.
    expect(play.closest('a')).toBeNull();
    expect(screen.getByRole('link', { name: /Cricket day by Asha/ })).toHaveAttribute(
      'href',
      '/moments/r1',
    );

    fireEvent.click(play);
    expect(onPlayingChange).toHaveBeenCalledWith(true);
  });

  it('plays the video on the card and reports when it ends', () => {
    const onPlayingChange = jest.fn();
    const moment = { ...baseMoment, videoSrc: 'https://cdn.test/reels/reel_videos/a.mp4' };
    const { rerender, container } = render(
      <MomentReelCard moment={moment} href="/moments/r1" onPlayingChange={onPlayingChange} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play Cricket day' }));
    rerender(
      <MomentReelCard
        moment={moment}
        href="/moments/r1"
        isPlaying
        onPlayingChange={onPlayingChange}
      />,
    );

    const video = container.querySelector('video') as HTMLVideoElement;
    expect(video).toHaveAttribute('src', moment.videoSrc);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Pause Cricket day' })).toBeInTheDocument();

    onPlayingChange.mockClear();
    fireEvent.ended(video);
    expect(onPlayingChange).toHaveBeenCalledWith(false);
  });

  it('embeds YouTube links with the JS API enabled', () => {
    const moment = { ...baseMoment, videoSrc: 'https://www.youtube.com/shorts/abcdefghijk' };
    const { rerender, container } = render(
      <MomentReelCard moment={moment} href="/moments/r1" onPlayingChange={jest.fn()} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Play Cricket day' }));
    rerender(
      <MomentReelCard moment={moment} href="/moments/r1" isPlaying onPlayingChange={jest.fn()} />,
    );

    const frame = container.querySelector('iframe') as HTMLIFrameElement;
    expect(frame.src).toContain('https://www.youtube.com/embed/abcdefghijk');
    expect(frame.src).toContain('enablejsapi=1');
  });

  it('records a reel view every time an uploaded video starts playing', () => {
    mockRecordView.mockClear();
    const moment = { ...baseMoment, videoSrc: 'https://cdn.test/reels/reel_videos/a.mp4' };
    const { rerender, container } = render(
      <MomentReelCard moment={moment} href="/moments/r1" onPlayingChange={jest.fn()} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Play Cricket day' }));
    rerender(
      <MomentReelCard moment={moment} href="/moments/r1" isPlaying onPlayingChange={jest.fn()} />,
    );

    const video = container.querySelector('video') as HTMLVideoElement;
    fireEvent.play(video);
    fireEvent.pause(video);
    fireEvent.play(video);

    expect(mockRecordView).toHaveBeenCalledTimes(2);
    expect(mockRecordView).toHaveBeenCalledWith('r1');
  });

  it('records a reel view each time a YouTube reel starts playing', () => {
    mockRecordView.mockClear();
    const onPlayingChange = jest.fn();
    const moment = { ...baseMoment, videoSrc: 'https://youtu.be/abcdefghijk' };
    const { rerender, container } = render(
      <MomentReelCard moment={moment} href="/moments/r1" onPlayingChange={onPlayingChange} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Play Cricket day' }));
    rerender(
      <MomentReelCard
        moment={moment}
        href="/moments/r1"
        isPlaying
        onPlayingChange={onPlayingChange}
      />,
    );
    const frame = container.querySelector('iframe') as HTMLIFrameElement;

    youtubeState(frame, 1); // playing
    youtubeState(frame, 1); // repeated status, not a new play
    youtubeState(frame, 2); // paused
    youtubeState(frame, 1); // resumed

    expect(mockRecordView).toHaveBeenCalledTimes(2);
    expect(onPlayingChange).toHaveBeenCalledWith(false);
  });

  it('keeps the old behaviour without a video or outside the carousel', () => {
    const { rerender } = render(
      <MomentReelCard moment={baseMoment} href="/moments/r1" onPlayingChange={jest.fn()} />,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    rerender(
      <MomentReelCard
        moment={{ ...baseMoment, videoSrc: 'https://cdn.test/a.mp4' }}
        href="/moments/r1"
      />,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
