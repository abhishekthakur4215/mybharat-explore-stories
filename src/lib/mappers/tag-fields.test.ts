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

  it('formats article tags with JSON array and legacy mirror fields', () => {
    expect(formatArticleTagFieldsForApi(['Leadership', 'Mentorship'])).toEqual({
      tag_name: 'Leadership, Mentorship',
      tag_id: stableTagId('Leadership'),
      tags: [
        { id: stableTagId('Leadership'), name: 'Leadership' },
        { id: stableTagId('Mentorship'), name: 'Mentorship' },
      ],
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
      tags: [],
    });
  });

  it('parses tags from array or comma-separated tag_name', () => {
    expect(parseTagNamesFromApi({ tags: ['A', 'B'] })).toEqual(['A', 'B']);
    expect(
      parseTagNamesFromApi({
        tags: [
          { id: 1, name: 'A' },
          { id: 2, name: 'B' },
        ],
      }),
    ).toEqual(['A', 'B']);
    expect(parseTagNamesFromApi({ tag_name: 'A, B ,C' })).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(parseTagNamesFromApi({})).toEqual([]);
  });
});
