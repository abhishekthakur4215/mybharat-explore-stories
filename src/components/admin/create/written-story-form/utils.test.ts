import {
  allFieldOrder,
  buildWrittenStoryFormIds,
  focusWrittenStoryField,
  step1Fields,
  step3Fields,
  stepForField,
  todayIsoDate,
} from './utils';

describe('written story form helpers', () => {
  it('uses the story-type-specific fields and keeps step order stable', () => {
    expect(step1Fields('Blog')).toEqual([
      'storyType',
      'title',
      'category',
      'cover',
      'authorBio',
    ]);
    expect(step3Fields('Blog')).toEqual([
      'authorName',
      'state',
      'district',
      'publishDate',
    ]);
    expect(allFieldOrder('Article')).toEqual([
      'storyType',
      'title',
      'shortDescription',
      'category',
      'tags',
      'cover',
      'authorBio',
      'body',
      'authorName',
      'authorType',
      'state',
      'district',
      'publishDate',
    ]);
  });

  it('maps fields to form steps and assigns deterministic IDs', () => {
    expect(stepForField('Blog', 'cover')).toBe(1);
    expect(stepForField('Blog', 'body')).toBe(2);
    expect(stepForField('Blog', 'authorName')).toBe(3);
    expect(buildWrittenStoryFormIds('create')).toEqual({
      title: 'create-title',
      shortDesc: 'create-short-desc',
      cover: 'create-cover',
      authorBio: 'create-author-bio',
      authorBioError: 'create-author-bio-error',
      body: 'create-body',
      bodyError: 'create-body-error',
      author: 'create-author',
      authorType: 'create-author-type',
      state: 'create-state',
      district: 'create-district',
      publishDate: 'create-publish-date',
      tags: 'create-tags',
      tagsMenu: 'create-tags-menu',
      category: 'create-category',
    });
  });

  it('focuses and scrolls the mapped field, and safely ignores a missing field', () => {
    const element = document.createElement('input');
    element.id = 'edit-author';
    document.body.appendChild(element);
    const scrollIntoView = jest.fn();
    element.scrollIntoView = scrollIntoView;
    const ids = buildWrittenStoryFormIds('edit');
    const focus = jest.spyOn(element, 'focus');

    focusWrittenStoryField(ids, 'authorName');

    expect(document.activeElement).toBe(element);
    expect(focus).toHaveBeenCalled();
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
    });
    expect(() => focusWrittenStoryField(ids, 'body')).not.toThrow();
    element.remove();
  });

  it('uses the shared IST date calculation for an explicit date', () => {
    expect(todayIsoDate(new Date('2024-12-31T20:00:00.000Z'))).toBe('2025-01-01');
  });
});
