import { BLOG_SECTION_LIMITS } from '@/lib/api/blog-config';
import type { BlogStoryCard, ChangeStorySideCard } from '@/types/blog';

const SIDE_VARIANTS = ['lavender', 'blue'] as const;

export type BlogSectionData = {
  featured: BlogStoryCard[];
  changeFeatured: BlogStoryCard | undefined;
  changeSide: ChangeStorySideCard[];
  journeys: BlogStoryCard[];
};

/** Split listing data into the landing sections that consume blogs. */
export function distributeBlogStories(
  stories: BlogStoryCard[],
): BlogSectionData {
  const { featured: featuredLimit, changeSide: changeSideLimit } =
    BLOG_SECTION_LIMITS;

  return {
    featured: stories.slice(0, featuredLimit),
    changeFeatured: stories[0],
    changeSide: stories
      .slice(1, 1 + changeSideLimit)
      .map((story, index) => ({
        ...story,
        variant: SIDE_VARIANTS[index] ?? 'blue',
      })),
    journeys: stories,
  };
}
