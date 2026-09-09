import type { BlogStoryCard } from '@/types/blog';

import {
  journeyArticleCatalog,
  loadChangeSectionStories,
  loadJourneyArticleStoryCards,
  resetLandingSectionCaches,
} from './landing-sections';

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
