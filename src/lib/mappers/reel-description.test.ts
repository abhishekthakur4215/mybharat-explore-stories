import {
  longDescriptionToBodyParagraphs,
  packReelDescription,
  unpackReelDescription,
} from './reel-description';

describe('reel-description', () => {
  it('packs short and long with a blank line', () => {
    expect(packReelDescription('Short blurb', 'Long about text')).toBe(
      'Short blurb\n\nLong about text',
    );
  });

  it('returns only short when long is empty', () => {
    expect(packReelDescription('Short only', '  ')).toBe('Short only');
  });

  it('unpacks packed description', () => {
    expect(
      unpackReelDescription('Short blurb\n\nPara one.\n\nPara two.'),
    ).toEqual({
      shortDescription: 'Short blurb',
      longDescription: 'Para one.\n\nPara two.',
    });
  });

  it('prefers explicit long_description field', () => {
    expect(
      unpackReelDescription('Short card text', 'About this reel body'),
    ).toEqual({
      shortDescription: 'Short card text',
      longDescription: 'About this reel body',
    });
  });

  it('splits long text into body paragraphs', () => {
    expect(
      longDescriptionToBodyParagraphs('First paragraph.\n\nSecond paragraph.'),
    ).toEqual(['First paragraph.', 'Second paragraph.']);
  });
});
