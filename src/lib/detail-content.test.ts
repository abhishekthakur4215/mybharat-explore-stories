import { FEATURED_STORIES } from '@/data/featured-stories';
import { encodeBlogIdParam } from '@/lib/id-crypto';
import {
  getAllDetailIds,
  getBreadcrumbLabels,
  getDetailByTypeAndId,
  getDetailRoute,
  getRelatedContent,
  podcastDetailToJourneyItem,
} from '@/lib/detail-content';

describe('detail-content', () => {
  it('returns breadcrumb labels per type', () => {
    expect(getBreadcrumbLabels('story').section).toMatch(/Featured/);
    expect(getBreadcrumbLabels('podcast').sectionHref).toContain('#podcasts');
  });

  it('lists ids and finds by id', () => {
    const ids = getAllDetailIds('story');
    expect(ids.length).toBeGreaterThan(0);
    expect(getDetailByTypeAndId('story', ids[0])?.id).toBe(ids[0]);
    expect(getDetailByTypeAndId('story', 'missing')).toBeNull();
  });

  it('builds detail routes', () => {
    expect(getDetailRoute('story', '1')).toBe(
      `/stories/${encodeBlogIdParam(1)}`,
    );
    expect(getDetailRoute('story', FEATURED_STORIES[0]!.id)).toBe(
      `/stories/${encodeURIComponent(FEATURED_STORIES[0]!.id)}`,
    );
    expect(getDetailRoute('podcast', 'p')).toBe('/podcasts/p');
  });

  it('resolves related content and podcast journey item', () => {
    const ids = getAllDetailIds('podcast');
    const related = getRelatedContent('podcast', ids.slice(0, 2));
    expect(related.length).toBeGreaterThan(0);
    const journey = podcastDetailToJourneyItem(related[0]);
    expect(journey.href).toContain('/podcasts/');
    expect(journey.title).toBe(related[0].title);
  });
});
