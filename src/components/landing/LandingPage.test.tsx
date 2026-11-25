import { act, render, waitFor } from '@testing-library/react';

import { LandingPage } from '@/components/landing/LandingPage';
import {
  loadChangeSectionStories,
  loadFeaturedPodcastStrip,
  loadFeaturedStoriesStrip,
  loadJourneyArticlePage,
  loadJourneyBlogPage,
  loadJourneyPodcastPage,
  loadJourneyReelPage,
  loadMomentsStrip,
} from '@/lib/api/landing-sections';

jest.mock('@/lib/api/landing-sections', () => ({
  loadFeaturedStoriesStrip: jest.fn(() => Promise.resolve([])),
  loadFeaturedPodcastStrip: jest.fn(() => Promise.resolve([])),
  loadChangeSectionStories: jest.fn(() =>
    Promise.resolve({ changeFeatured: undefined, changeSide: [] }),
  ),
  loadJourneyArticlePage: jest.fn(() => Promise.resolve({ items: [], total: 0 })),
  loadJourneyBlogPage: jest.fn(() => Promise.resolve({ items: [], total: 0 })),
  loadJourneyPodcastPage: jest.fn(() => Promise.resolve({ items: [], total: 0 })),
  loadJourneyReelPage: jest.fn(() => Promise.resolve({ items: [], total: 0 })),
  loadMomentsStrip: jest.fn(() => Promise.resolve([])),
  PODCAST_STRIP_LIMIT: 3,
  MOMENTS_STRIP_LIMIT: 4,
  CHANGE_STORIES_LIMIT: 10,
  resetLandingSectionCaches: jest.fn(),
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

function observerFor(
  instances: TriggerableObserver[],
  id: string,
): TriggerableObserver | undefined {
  return instances.find((instance) => instance.target?.id === id);
}

describe('LandingPage lazy section fetch', () => {
  const originalObserver = window.IntersectionObserver;

  afterEach(() => {
    window.IntersectionObserver = originalObserver;
    jest.clearAllMocks();
  });

  it('does not fetch idle sections until they near the viewport', async () => {
    const instances = installTriggerableObserver();
    render(<LandingPage />);

    expect(loadFeaturedStoriesStrip).not.toHaveBeenCalled();
    expect(loadFeaturedPodcastStrip).not.toHaveBeenCalled();
    expect(loadChangeSectionStories).not.toHaveBeenCalled();
    expect(loadMomentsStrip).not.toHaveBeenCalled();
    expect(loadJourneyBlogPage).not.toHaveBeenCalled();
    expect(loadJourneyArticlePage).not.toHaveBeenCalled();
    expect(loadJourneyPodcastPage).not.toHaveBeenCalled();
    expect(loadJourneyReelPage).not.toHaveBeenCalled();

    act(() => {
      observerFor(instances, 'featured-stories')?.trigger(true);
    });

    await waitFor(() => {
      expect(loadFeaturedStoriesStrip).toHaveBeenCalledTimes(1);
    });
    expect(loadFeaturedPodcastStrip).not.toHaveBeenCalled();
    expect(loadChangeSectionStories).not.toHaveBeenCalled();
    expect(loadMomentsStrip).not.toHaveBeenCalled();
    expect(loadJourneyBlogPage).not.toHaveBeenCalled();
  });
});
