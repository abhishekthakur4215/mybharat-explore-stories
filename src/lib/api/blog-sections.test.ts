import { distributeBlogStories } from '@/lib/api/blog-sections';
import type { BlogStoryCard } from '@/types/blog';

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
    href: `/success-stories/stories/${id}`,
  };
}

describe('distributeBlogStories', () => {
  it('splits stories into landing sections', () => {
    const stories = [card('1'), card('2'), card('3'), card('4')];
    const sections = distributeBlogStories(stories);
    expect(sections.featured.length).toBeGreaterThan(0);
    expect(sections.changeFeatured?.id).toBe('1');
    expect(sections.changeSide.every((s) => s.variant)).toBe(true);
    expect(sections.journeys).toHaveLength(4);
  });

  it('handles empty list', () => {
    const sections = distributeBlogStories([]);
    expect(sections.featured).toEqual([]);
    expect(sections.changeFeatured).toBeUndefined();
    expect(sections.changeSide).toEqual([]);
  });
});
