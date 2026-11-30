import { sampleBlogItem } from '@/fixtures/blog';
import { samplePodcastItem } from '@/fixtures/podcast';
import type { FeaturedContent } from '@/types/featured';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-featured-token' : undefined,
  ),
}));

import {
  findArticleByContentId,
  findBlogByContentId,
  findPodcastByContentId,
  hydrateFeaturedBlogCards,
  hydrateFeaturedPodcastEpisodes,
  hydrateFeaturedStoryCards,
  hydrateModerationFeaturedItems,
  moderationContentTypeToFeatured,
  parseFeaturedContentId,
} from './featured';

const blogPlacement: FeaturedContent = {
  id: 1,
  content_type: 'blog',
  content_id: sampleBlogItem.blog_id,
  category: 'youth',
  position: 2,
  featured: true,
  from_date: '2026-07-20',
  to_date: '2026-08-20',
  posted_by: '7',
  featured_by: '7',
  approved_at: '2026-07-20 10:00:00',
  created_at: '2026-07-20T00:00:00Z',
  updated_at: '2026-07-20T00:00:00Z',
};

const podcastPlacement: FeaturedContent = {
  ...blogPlacement,
  id: 2,
  content_type: 'podcast',
  content_id: Number(samplePodcastItem.podcast_id),
  position: 1,
};

const articlePlacement: FeaturedContent = {
  ...blogPlacement,
  id: 3,
  content_type: 'article',
  content_id: 27,
  position: 1,
};

const sampleArticleItem = {
  id: 'article-uuid',
  article_id: 27,
  title: 'A Journey of Community Leadership',
  article_status: 1,
  authorName: 'Aishwarya Singh',
  author_state: 'DELHI',
  author_district: 'New Delhi',
  publishedAt: '2026-07-17T10:30:00.000Z',
};

describe('featured-hydrate', () => {
  it('maps moderation content types and parses content ids', () => {
    expect(moderationContentTypeToFeatured('written')).toBe('blog');
    expect(moderationContentTypeToFeatured('article')).toBe('article');
    expect(moderationContentTypeToFeatured('podcast')).toBe('podcast');
    expect(moderationContentTypeToFeatured('reel')).toBe('reel');
    expect(parseFeaturedContentId('101')).toBe(101);
    expect(parseFeaturedContentId('bridging-cultures')).toBeNull();
  });

  it('finds source content by content_id', () => {
    expect(findBlogByContentId([sampleBlogItem], 101)?.blog_id).toBe(101);
    expect(
      findPodcastByContentId([samplePodcastItem], 201)?.podcast_id,
    ).toBe(201);
    expect(findArticleByContentId([sampleArticleItem], 27)?.article_id).toBe(27);
    expect(findBlogByContentId([sampleBlogItem], 999)).toBeNull();
  });

  it('hydrates blog cards in placement position order and skips missing', async () => {
    const cards = await hydrateFeaturedBlogCards([
      { ...blogPlacement, position: 2, content_id: 999 },
      { ...blogPlacement, id: 3, position: 1 },
    ]);
    expect(cards).toHaveLength(1);
    expect(cards[0]?.id).toBe(String(sampleBlogItem.blog_id));
  });

  it('hydrates featured story cards with blogs and articles by position', async () => {
    const cards = await hydrateFeaturedStoryCards([
      { ...blogPlacement, position: 2 },
      articlePlacement,
    ]);
    expect(cards.map((card) => card.title)).toEqual([
      sampleArticleItem.title,
      sampleBlogItem.blog_title,
    ]);
    expect(cards[0]?.id).toBe(`article-${sampleArticleItem.id}`);
    expect(cards[0]?.href).toBe(`/articles/${sampleArticleItem.id}`);
  });

  it('hydrates podcast episodes by numeric content_id', async () => {
    const episodes = await hydrateFeaturedPodcastEpisodes([podcastPlacement]);
    expect(episodes).toHaveLength(1);
    expect(episodes[0]?.title).toContain('Bridging');
  });

  it('hydrates moderation featured rows with featuredRecordId', async () => {
    const items = await hydrateModerationFeaturedItems([
      podcastPlacement,
      blogPlacement,
    ]);
    expect(items.map((item) => item.contentType)).toEqual([
      'podcast',
      'written',
    ]);
    expect(items[0]?.featuredRecordId).toBe(2);
    expect(items[1]?.featuredRecordId).toBe(1);
    expect(items[0]?.position).toBe(1);
    expect(items[1]?.position).toBe(2);
  });

  it('hydrates article featured rows by article_id without needing other types', async () => {
    const items = await hydrateModerationFeaturedItems([articlePlacement]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 'article-27',
      contentType: 'article',
      typeLabel: 'Article',
      featuredRecordId: 3,
      contentId: 27,
      submittedBy: 'Aishwarya Singh',
    });
  });
});
