import {
  findCategoryForTag,
  resolveReelCategory,
} from './reel-category';

const SAMPLE_MAP = {
  Volunteering: ['NYV', 'Community Service'],
  'Skill Development': ['Apprenticeship', 'Leadership'],
  'Youth Leadership': ['Mentorship'],
};

describe('resolveReelCategory', () => {
  it('prefers category_name', () => {
    expect(
      resolveReelCategory({
        id: '1',
        category_name: 'Volunteering',
        category: 'Events',
        tag_name: 'NYV',
      }),
    ).toBe('Volunteering');
  });

  it('uses category string when category_name missing', () => {
    expect(resolveReelCategory({ id: '1', category: 'Events' })).toBe('Events');
  });

  it('uses nested category.name', () => {
    expect(
      resolveReelCategory({ id: '1', category: { name: 'Skill Development' } }),
    ).toBe('Skill Development');
  });

  it('uses categories[] when category_name missing', () => {
    expect(
      resolveReelCategory({
        id: '1',
        categories: [{ name: 'Health & Wellness' }],
        tag_name: 'NYV',
      }),
    ).toBe('Health & Wellness');
  });

  it('does not display tag_name as the category', () => {
    expect(
      resolveReelCategory({
        id: '1',
        categories: [],
        tag_name: 'Apprenticeship',
      }),
    ).toBe('');
  });

  it('maps tag_name to its CDN parent category when map is provided', () => {
    expect(
      resolveReelCategory(
        {
          id: '1',
          categories: [],
          tag_name: 'Apprenticeship',
        },
        SAMPLE_MAP,
      ),
    ).toBe('Skill Development');
    expect(
      resolveReelCategory(
        {
          id: '2',
          tag_name: 'NYV',
        },
        SAMPLE_MAP,
      ),
    ).toBe('Volunteering');
  });
});

describe('findCategoryForTag', () => {
  it('returns the parent category for a known tag', () => {
    expect(findCategoryForTag('NYV', SAMPLE_MAP)).toBe('Volunteering');
  });

  it('returns the category itself when value matches a category key', () => {
    expect(findCategoryForTag('Youth Leadership', SAMPLE_MAP)).toBe(
      'Youth Leadership',
    );
  });

  it('returns empty for unknown tags', () => {
    expect(findCategoryForTag('Unknown Tag', SAMPLE_MAP)).toBe('');
  });
});
