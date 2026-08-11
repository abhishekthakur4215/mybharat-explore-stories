import {
  formatArticleTagFieldsForApi,
  formatTagFieldsForApi,
  parseTagNamesFromApi,
} from './tag-fields';
import { stableTagId } from './written-story-to-article';

describe('tag-fields mapper', () => {
  it('formats multiple tags as comma-separated names and ids for blogs', () => {
    expect(formatTagFieldsForApi(['Leadership', 'Mentorship'])).toEqual({
      tag_name: 'Leadership,Mentorship',
      tag_id: `${stableTagId('Leadership')},${stableTagId('Mentorship')}`,
    });
  });

  it('formats article tags with a single integer tag_id', () => {
    expect(formatArticleTagFieldsForApi(['Leadership', 'Mentorship'])).toEqual({
      tag_name: 'Leadership,Mentorship',
      tag_id: stableTagId('Leadership'),
    });
  });

  it('returns empty values when no tags are selected', () => {
    expect(formatTagFieldsForApi([])).toEqual({
      tag_name: '',
      tag_id: '',
    });
    expect(formatArticleTagFieldsForApi([])).toEqual({
      tag_name: '',
      tag_id: 0,
    });
  });

  it('parses tags from array or comma-separated tag_name', () => {
    expect(parseTagNamesFromApi({ tags: ['A', 'B'] })).toEqual(['A', 'B']);
    expect(parseTagNamesFromApi({ tag_name: 'A, B ,C' })).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(parseTagNamesFromApi({})).toEqual([]);
  });
});
