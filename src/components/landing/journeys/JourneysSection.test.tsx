import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { JourneysSection } from '@/components/landing/journeys/JourneysSection';
import {
  loadJourneyArticleStoryCards,
  loadJourneyBlogStories,
  loadJourneyPodcastStories,
} from '@/lib/api/landing-sections';

jest.mock('@/lib/api/landing-sections', () => ({
  loadJourneyArticleStoryCards: jest.fn(() => Promise.resolve([])),
  loadJourneyBlogStories: jest.fn(() => Promise.resolve([])),
  loadJourneyPodcastStories: jest.fn((_token, onPartial) => {
    onPartial?.([]);
    return Promise.resolve([]);
  }),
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

  it('prefetches podcasts in the background when Journeys enters view', async () => {
    const instances = installTriggerableObserver();
    render(<JourneysSection />);

    expect(loadJourneyBlogStories).not.toHaveBeenCalled();
    expect(loadJourneyArticleStoryCards).not.toHaveBeenCalled();
    expect(loadJourneyPodcastStories).not.toHaveBeenCalled();

    act(() => {
      instances[0]?.trigger(true);
    });

    await waitFor(() => {
      expect(loadJourneyBlogStories).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(loadJourneyPodcastStories).toHaveBeenCalledTimes(1);
    });
    expect(loadJourneyArticleStoryCards).not.toHaveBeenCalled();
  });

  it('does not start a second podcast fetch when the Podcasts tab is opened', async () => {
    const user = userEvent.setup();
    const instances = installTriggerableObserver();
    render(<JourneysSection />);
    act(() => {
      instances[0]?.trigger(true);
    });

    await waitFor(() => {
      expect(loadJourneyPodcastStories).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getByRole('tab', { name: 'Podcasts' }));

    expect(loadJourneyPodcastStories).toHaveBeenCalledTimes(1);
    expect(loadJourneyArticleStoryCards).not.toHaveBeenCalled();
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
    let resolveCatalog!: (value: typeof firstPage) => void;
    (
      loadJourneyPodcastStories as jest.MockedFunction<
        typeof loadJourneyPodcastStories
      >
    ).mockImplementation((_token, onPartial) => {
      onPartial?.(firstPage);
      return new Promise((resolve) => {
        resolveCatalog = resolve;
      });
    });

    render(<JourneysSection />);
    act(() => {
      instances[0]?.trigger(true);
    });
    await waitFor(() => {
      expect(loadJourneyBlogStories).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getByRole('tab', { name: 'Podcasts' }));

    await waitFor(() => {
      expect(screen.getByText('First Page Episode')).toBeInTheDocument();
    });
    expect(screen.queryByText('Fetching podcasts…')).not.toBeInTheDocument();
    resolveCatalog(firstPage);
  });

  it('fetches the Article tab from a ?tab=articles deep link when hashed to Journeys', async () => {
    window.history.replaceState(null, '', '/?tab=articles#journeys-section');
    installTriggerableObserver();
    render(<JourneysSection />);

    await waitFor(() => {
      expect(loadJourneyArticleStoryCards).toHaveBeenCalledTimes(1);
    });
    expect(loadJourneyBlogStories).not.toHaveBeenCalled();
    expect(loadJourneyPodcastStories).toHaveBeenCalled();
  });
});
