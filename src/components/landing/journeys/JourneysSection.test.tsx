import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { JourneysSection } from '@/components/landing/journeys/JourneysSection';
import {
  loadJourneyArticlePage,
  loadJourneyBlogPage,
  loadJourneyPodcastPage,
  loadJourneyReelPage,
} from '@/lib/api/landing-sections';
import { recordReelView } from '@/lib/api/reels';

jest.mock('@/lib/api/reels', () => ({
  recordReelView: jest.fn(() => Promise.resolve({ reel_id: 'r0', view_count: 1 })),
}));

jest.mock('@/lib/api/landing-sections', () => ({
  loadJourneyArticlePage: jest.fn(() => Promise.resolve({ items: [], total: 0 })),
  loadJourneyBlogPage: jest.fn(() => Promise.resolve({ items: [], total: 0 })),
  loadJourneyPodcastPage: jest.fn(() => Promise.resolve({ items: [], total: 0 })),
  loadJourneyReelPage: jest.fn(() => Promise.resolve({ items: [], total: 0 })),
}));

type TriggerableObserver = IntersectionObserver & {
  callback: IntersectionObserverCallback;
  target: Element | null;
  trigger: (isIntersecting?: boolean) => void;
};

function installTriggerableObserver() {
  const instances: TriggerableObserver[] = [];

  class IntersectionObserverMock {
    callback: IntersectionObserverCallback;
    target: Element | null = null;
    root = null;
    rootMargin = '';
    thresholds = [0];
    observe = jest.fn((target: Element) => {
      this.target = target;
    });
    unobserve = jest.fn();
    disconnect = jest.fn();
    takeRecords = () => [];
    trigger(isIntersecting = true) {
      const entry = {
        isIntersecting,
        target: this.target ?? document.createElement('div'),
      } as IntersectionObserverEntry;
      this.callback([entry], this as unknown as IntersectionObserver);
    }

    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback;
      instances.push(this as unknown as TriggerableObserver);
    }
  }

  window.IntersectionObserver =
    IntersectionObserverMock as unknown as typeof IntersectionObserver;
  return instances;
}

describe('JourneysSection lazy per-tab fetch', () => {
  const originalObserver = window.IntersectionObserver;

  afterEach(() => {
    window.IntersectionObserver = originalObserver;
    window.history.replaceState(null, '', '/');
    jest.clearAllMocks();
  });

  it('fetches only articles when Journeys enters view on the default Article tab', async () => {
    const instances = installTriggerableObserver();
    render(<JourneysSection />);

    expect(loadJourneyBlogPage).not.toHaveBeenCalled();
    expect(loadJourneyArticlePage).not.toHaveBeenCalled();
    expect(loadJourneyPodcastPage).not.toHaveBeenCalled();

    act(() => {
      instances[0]?.trigger(true);
    });

    await waitFor(() => {
      expect(loadJourneyArticlePage).toHaveBeenCalledTimes(1);
    });
    expect(loadJourneyArticlePage).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      expect.objectContaining({}),
      70,
    );
    expect(loadJourneyBlogPage).not.toHaveBeenCalled();
    expect(loadJourneyPodcastPage).not.toHaveBeenCalled();
  });

  it('uses the 70-word description cap for homepage Blog cards', async () => {
    const user = userEvent.setup();
    const instances = installTriggerableObserver();
    render(<JourneysSection />);

    act(() => {
      instances[0]?.trigger(true);
    });
    await waitFor(() => {
      expect(loadJourneyArticlePage).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getByRole('tab', { name: 'Blog' }));
    await waitFor(() => {
      expect(loadJourneyBlogPage).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        expect.objectContaining({}),
        70,
      );
    });
  });

  it('fetches podcasts once when the Podcasts tab is opened', async () => {
    const user = userEvent.setup();
    const instances = installTriggerableObserver();
    render(<JourneysSection />);
    act(() => {
      instances[0]?.trigger(true);
    });

    await waitFor(() => {
      expect(loadJourneyArticlePage).toHaveBeenCalledTimes(1);
    });
    expect(loadJourneyPodcastPage).not.toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: 'Podcasts' }));

    await waitFor(() => {
      expect(loadJourneyPodcastPage).toHaveBeenCalledTimes(1);
    });
    expect(loadJourneyBlogPage).not.toHaveBeenCalled();
  });

  it('hides Fetching podcasts once the first page of episodes arrives', async () => {
    const user = userEvent.setup();
    const instances = installTriggerableObserver();
    const firstPage = [
      {
        id: 'podcast-partial',
        title: 'First Page Episode',
        author: 'MY Bharat Podcast',
        location: 'India',
        date: '30 July, 2026',
        likes: '1 Likes',
        imageSrc: '/x.jpg',
        imageAlt: 'cover',
      },
    ];
    (
      loadJourneyPodcastPage as jest.MockedFunction<
        typeof loadJourneyPodcastPage
      >
    ).mockResolvedValue({ items: firstPage, total: 1 });

    render(<JourneysSection />);
    act(() => {
      instances[0]?.trigger(true);
    });
    await waitFor(() => {
      expect(loadJourneyArticlePage).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getByRole('tab', { name: 'Podcasts' }));

    await waitFor(() => {
      expect(screen.getByText('First Page Episode')).toBeInTheDocument();
    });
    expect(screen.queryByText('Fetching podcasts…')).not.toBeInTheDocument();
  });

  it('fetches the Article tab from a ?tab=articles deep link when hashed to Journeys', async () => {
    window.history.replaceState(null, '', '/?tab=articles#journeys-section');
    installTriggerableObserver();
    render(<JourneysSection />);

    await waitFor(() => {
      expect(loadJourneyArticlePage).toHaveBeenCalledTimes(1);
    });
    expect(loadJourneyBlogPage).not.toHaveBeenCalled();
    expect(loadJourneyPodcastPage).not.toHaveBeenCalled();
  });

  describe('Reels page size', () => {
    const reelItems = Array.from({ length: 6 }, (_, i) => ({
      id: `r${i}`,
      tag: 'Reel',
      title: `Reel ${i}`,
      author: 'A',
      location: 'L',
      likes: '0',
      duration: '0s',
      imageSrc: '/x.jpg',
      imageAlt: 'x',
    }));

    beforeEach(() => {
      (
        loadJourneyReelPage as jest.MockedFunction<typeof loadJourneyReelPage>
      ).mockResolvedValue({ items: reelItems, total: 20 });
    });

    async function openReels() {
      const user = userEvent.setup();
      const instances = installTriggerableObserver();
      render(<JourneysSection />);
      act(() => {
        instances[0]?.trigger(true);
      });
      await waitFor(() => {
        expect(loadJourneyArticlePage).toHaveBeenCalledTimes(1);
      });
      await user.click(screen.getByRole('tab', { name: 'Reels' }));
      await screen.findByText('Reel 0');
      return user;
    }

    it('opens at 6 per page with 3 / 6 / 12 / 18 options', async () => {
      await openReels();

      expect(loadJourneyReelPage).toHaveBeenLastCalledWith(
        1,
        6,
        expect.anything(),
        { token: undefined },
      );
      expect(screen.getByLabelText('Items per page')).toHaveValue('6');
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        '3',
        '6',
        '12',
        '18',
      ]);
    });

    it('fetches the chosen size, and resets to 6 when the tab is reopened', async () => {
      const user = await openReels();

      await user.selectOptions(screen.getByLabelText('Items per page'), '12');
      await waitFor(() => {
        expect(loadJourneyReelPage).toHaveBeenLastCalledWith(
          1,
          12,
          expect.anything(),
          { token: undefined },
        );
      });

      // Other tabs keep their own options.
      await user.click(screen.getByRole('tab', { name: 'Podcasts' }));
      await user.click(screen.getByRole('tab', { name: 'Reels' }));
      await waitFor(() => {
        expect(screen.getByLabelText('Items per page')).toHaveValue('6');
      });
      expect(loadJourneyReelPage).toHaveBeenLastCalledWith(
        1,
        6,
        expect.anything(),
        { token: undefined },
      );
    });
  });

  describe('Reels inline play', () => {
    const playableReels = Array.from({ length: 3 }, (_, i) => ({
      id: `r${i}`,
      tag: 'Reel',
      title: `Reel ${i}`,
      author: 'A',
      location: 'L',
      likes: '0',
      duration: '0s',
      imageSrc: '/x.jpg',
      imageAlt: 'x',
      videoSrc: `https://cdn.test/reels/reel_videos/r${i}.mp4`,
    }));

    beforeEach(() => {
      jest
        .spyOn(HTMLMediaElement.prototype, 'play')
        .mockImplementation(() => Promise.resolve());
      jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
      (
        loadJourneyReelPage as jest.MockedFunction<typeof loadJourneyReelPage>
      ).mockResolvedValue({ items: playableReels, total: 3 });
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('plays a reel on its card, records a view, and plays one at a time', async () => {
      const user = userEvent.setup();
      const instances = installTriggerableObserver();
      const { container } = render(<JourneysSection />);
      act(() => {
        instances[0]?.trigger(true);
      });
      await waitFor(() => expect(loadJourneyArticlePage).toHaveBeenCalledTimes(1));
      await user.click(screen.getByRole('tab', { name: 'Reels' }));
      await screen.findByText('Reel 0');

      // Play button is not the card link: no navigation, video plays on the card.
      await user.click(screen.getByRole('button', { name: 'Play Reel 0' }));
      expect(screen.getByRole('button', { name: 'Pause Reel 0' })).toBeInTheDocument();
      const video = container.querySelector('video') as HTMLVideoElement;
      expect(video).toHaveAttribute('src', playableReels[0].videoSrc);

      act(() => {
        video.dispatchEvent(new Event('play'));
      });
      expect(recordReelView).toHaveBeenCalledWith('r0');

      // Starting another reel stops the first.
      await user.click(screen.getByRole('button', { name: 'Play Reel 1' }));
      expect(screen.getByRole('button', { name: 'Play Reel 0' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Pause Reel 1' })).toBeInTheDocument();
    });
  });

  it('fetches podcasts from a ?tab=podcasts deep link when hashed to Journeys', async () => {
    window.history.replaceState(null, '', '/?tab=podcasts#journeys-section');
    installTriggerableObserver();
    render(<JourneysSection />);

    await waitFor(() => {
      expect(loadJourneyPodcastPage).toHaveBeenCalledTimes(1);
    });
    expect(loadJourneyBlogPage).not.toHaveBeenCalled();
    expect(loadJourneyArticlePage).not.toHaveBeenCalled();
  });
});
