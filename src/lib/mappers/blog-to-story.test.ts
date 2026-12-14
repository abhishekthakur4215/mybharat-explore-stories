import {
  formatBlogDate,
  formatBlogLocation,
  mapBlogItemToCard,
  mapBlogItemsToCards,
  stripHtml,
  truncateText,
  truncateWords,
} from '@/lib/mappers/blog-to-story';
import { sampleBlogItem, samplePendingBlogItem } from '@/fixtures/blog';

describe('blog-to-story mappers', () => {
  it('strips html entities', () => {
    expect(stripHtml('<b>Hi&nbsp;&amp; bye</b>')).toBe('Hi & bye');
  });

  it('truncates long text', () => {
    expect(truncateText('a'.repeat(120), 10)).toMatch(/…$/);
    expect(truncateText('short', 10)).toBe('short');
    expect(truncateWords('one two three four', 3)).toBe('one two three…');
  });

  it('formats valid dates and passes through invalid', () => {
    expect(formatBlogDate('2026-07-15')).toMatch(/2026/);
    expect(formatBlogDate('not-a-date')).toBe('not-a-date');
  });

  it('maps published blog item to card', () => {
    const card = mapBlogItemToCard(sampleBlogItem);
    expect(card?.title).toBe(sampleBlogItem.blog_title);
    expect(card?.href).toContain('/stories/');
    expect(card?.author).toBe('Sneha Verma');
    expect(card?.authorState).toBe('Delhi');
    expect(card?.location).toBe('New Delhi, Delhi');
  });

  it('formats CDN state and district for cards', () => {
    expect(
      formatBlogLocation({
        ...sampleBlogItem,
        author_address: '',
        author_state: '',
        author_city: '',
        state: 'UTTAR PRADESH',
        district: 'LUCKNOW',
      }),
    ).toBe('Lucknow, Uttar Pradesh');
    expect(
      formatBlogLocation({
        ...sampleBlogItem,
        author_address: '',
        author_state: '',
        author_city: '',
        state: 'DELHI',
        district: '',
      }),
    ).toBe('Delhi');
  });

  it('does not use a district as the author state when state is missing', () => {
    const card = mapBlogItemToCard({
      ...sampleBlogItem,
      author_state: '',
      state: '',
      district: 'LUCKNOW',
      author_district: 'LUCKNOW',
    });

    expect(card?.authorState).toBeUndefined();
  });

  it('resolves the author state name from its master id', () => {
    const card = mapBlogItemToCard(
      {
        ...sampleBlogItem,
        author_state: '',
        state: '',
        author_state_id: 35,
      },
      { masterStates: [{ id: 35, name: 'UTTAR PRADESH', lgdcode: 9 }] },
    );

    expect(card?.authorState).toBe('Uttar Pradesh');
  });

  it('resolves a numeric state value from the master list', () => {
    const card = mapBlogItemToCard(
      {
        ...sampleBlogItem,
        author_state: '35',
        state: '',
        author_state_id: undefined,
      },
      { masterStates: [{ id: 35, name: 'UTTAR PRADESH', lgdcode: 9 }] },
    );

    expect(card?.authorState).toBe('Uttar Pradesh');
  });

  it('limits journey blog descriptions to 100 words when requested', () => {
    const description = Array.from({ length: 102 }, (_, index) => `word${index}`).join(' ');
    const card = mapBlogItemToCard(
      { ...sampleBlogItem, blog_description: description },
      { descriptionMaxWords: 100 },
    );

    expect(card?.description.split(/\s+/)).toHaveLength(100);
    expect(card?.description).toMatch(/…$/);
  });

  it('returns null without title', () => {
    expect(
      mapBlogItemToCard({ ...sampleBlogItem, blog_title: '   ' }),
    ).toBeNull();
  });

  it('filters to published and sorts newest first', () => {
    const older = {
      ...sampleBlogItem,
      blog_id: 50,
      posted_date: '2026-01-01',
    };
    const cards = mapBlogItemsToCards([
      older,
      sampleBlogItem,
      samplePendingBlogItem,
    ]);
    expect(cards).toHaveLength(2);
    expect(cards[0].id).toBe(String(sampleBlogItem.blog_id));
  });
});
