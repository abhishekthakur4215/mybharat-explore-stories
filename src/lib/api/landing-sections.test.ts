import { samplePodcastItem } from '@/fixtures/podcast';
import { fetchPublicPodcastPage } from '@/lib/api/podcasts';
import { fetchAllFeaturedFromSearchApi } from '@/lib/api/search-content';
import type { BlogStoryCard } from '@/types/blog';
import type { FeaturedContent } from '@/types/featured';
import type { PodcastApiItem, PodcastListPage } from '@/types/podcast';

import {
  journeyArticleCatalog,
  loadChangeSectionStories,
  loadFeaturedPodcastStrip,
  loadJourneyArticleStoryCards,
  loadJourneyPodcastPage,
  resetLandingSectionCaches,
} from './landing-sections';

jest.mock('@/lib/api/search-content', () => {
  const actual = jest.requireActual('@/lib/api/search-content');
  return { ...actual, fetchAllFeaturedFromSearchApi: jest.fn() };
});

jest.mock('@/lib/api/podcasts', () => {
  const actual = jest.requireActual('@/lib/api/podcasts');
  return {
    ...actual,
    fetchPublicPodcastPage: jest.fn(),
  };
});

const mockedFetchFeatured = fetchAllFeaturedFromSearchApi as jest.MockedFunction<
  typeof fetchAllFeaturedFromSearchApi
>;
const mockedFetchPublicPodcastPage =
  fetchPublicPodcastPage as jest.MockedFunction<typeof fetchPublicPodcastPage>;

function podcastPage(items: PodcastApiItem[], page = 1, limit = 10): PodcastListPage {
  return {
    items,
    total: items.length,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(items.length / limit) || 1),
  };
}

function card(id: string): BlogStoryCard {
  return {
    id,
    tag: 't',
    title: `Title ${id}`,
    description: 'd',
    author: 'a',
    date: '1 Jul 2026',
    imageSrc: '/x.jpg',
    imageAlt: 'x',
    href: `/stories/${id}`,
  };
}

describe('landing section article cache', () => {
  afterEach(() => {
    resetLandingSectionCaches();
  });

  it('reuses the in-flight article promise for Change and Journeys Article', async () => {
    let resolveArticles!: (value: BlogStoryCard[]) => void;
    const fetchArticles = jest.fn(
      () =>
        new Promise<BlogStoryCard[]>((resolve) => {
          resolveArticles = resolve;
        }),
    );
    journeyArticleCatalog.fetch = fetchArticles;

    const first = loadJourneyArticleStoryCards();
    const changePromise = loadChangeSectionStories();

    expect(first).toBe(loadJourneyArticleStoryCards());
    expect(fetchArticles).toHaveBeenCalledTimes(1);

    resolveArticles([card('a1'), card('a2')]);

    const [articles, change] = await Promise.all([first, changePromise]);
    expect(articles.map((item) => item.id)).toEqual(['a1', 'a2']);
    expect(change.changeFeatured?.id).toBe('a1');
    expect(fetchArticles).toHaveBeenCalledTimes(1);
  });
});

describe('loadFeaturedPodcastStrip', () => {
  afterEach(() => {
    resetLandingSectionCaches();
    mockedFetchFeatured.mockReset();
    mockedFetchPublicPodcastPage.mockReset();
  });

  it('fills the carousel from the public listing when no featured placements exist', async () => {
    mockedFetchFeatured.mockResolvedValue([]);
    mockedFetchPublicPodcastPage.mockResolvedValue(
      podcastPage([
        samplePodcastItem,
      {
        ...samplePodcastItem,
        id: 'pod-2',
        podcast_id: 202,
        slug: 'second-episode',
        title: 'Second Episode',
      },
      {
        ...samplePodcastItem,
        id: 'pod-3',
        podcast_id: 203,
        slug: 'third-episode',
        title: 'Third Episode',
      },
      {
        ...samplePodcastItem,
        id: 'pod-4',
        podcast_id: 204,
        slug: 'fourth-episode',
        title: 'Fourth Episode',
      },
    ]),
    );

    const episodes = await loadFeaturedPodcastStrip();

    expect(episodes.map((item) => item.title)).toEqual([
      'Bridging Cultures Through Art',
      'Second Episode',
      'Third Episode',
    ]);
  });

  it('keeps featured episodes first, then fills remaining carousel slots from the listing', async () => {
    const featuredPlacement = {
      id: 9,
      content_type: 'podcast',
      content_id: 203,
      category: 'youth',
      position: 1,
      featured: true,
      from_date: '2026-07-20',
      to_date: '2099-12-31',
      posted_by: '7',
      featured_by: '7',
      approved_at: '2026-07-20 10:00:00',
      created_at: '2026-07-20T00:00:00Z',
      updated_at: '2026-07-20T00:00:00Z',
    } as FeaturedContent;
    const catalog: PodcastApiItem[] = [
      samplePodcastItem,
      {
        ...samplePodcastItem,
        id: 'pod-2',
        podcast_id: 202,
        slug: 'second-episode',
        title: 'Second Episode',
      },
      {
        ...samplePodcastItem,
        id: 'pod-3',
        podcast_id: 203,
        slug: 'featured-episode',
        title: 'Featured Episode',
      },
    ];
    mockedFetchFeatured.mockResolvedValue([featuredPlacement]);
    mockedFetchPublicPodcastPage.mockResolvedValue(podcastPage(catalog));

    const episodes = await loadFeaturedPodcastStrip();

    expect(episodes.map((item) => item.title)).toEqual([
      'Featured Episode',
      'Bridging Cultures Through Art',
      'Second Episode',
    ]);
  });
});

describe('loadJourneyPodcastPage', () => {
  afterEach(() => {
    resetLandingSectionCaches();
    mockedFetchPublicPodcastPage.mockReset();
  });

  it('requests the visible page with limit, not the full catalog', async () => {
    mockedFetchPublicPodcastPage.mockResolvedValue(
      podcastPage([samplePodcastItem], 1, 4),
    );

    const result = await loadJourneyPodcastPage(1, 4);

    expect(result.items).toHaveLength(1);
    expect(mockedFetchPublicPodcastPage).toHaveBeenCalledWith({
      page: 1,
      limit: 4,
    });
  });
});
