import {
  readPodcastMetaCache,
  writePodcastMetaCache,
} from './podcast-meta-cache';

describe('podcast metadata cache', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
    jest.restoreAllMocks();
  });

  it('normalizes keys and trims metadata when writing and reading', () => {
    writePodcastMetaCache([' Episode  One ', 42], {
      category: '  Youth  ',
      authorName: ' Asha ',
      thumbnailUrl: ' https://cdn.test/cover.jpg ',
    });

    expect(readPodcastMetaCache(['missing', 'episode one'])).toEqual({
      category: 'Youth',
      authorName: 'Asha',
      thumbnailUrl: 'https://cdn.test/cover.jpg',
      useDefaultCover: false,
    });
    expect(readPodcastMetaCache([42])).toEqual({
      category: 'Youth',
      authorName: 'Asha',
      thumbnailUrl: 'https://cdn.test/cover.jpg',
      useDefaultCover: false,
    });
  });

  it('merges patches and switches explicitly between uploaded and default covers', () => {
    writePodcastMetaCache(['episode'], {
      category: 'Community',
      thumbnailUrl: 'https://cdn.test/old.jpg',
    });
    writePodcastMetaCache(['EPISODE'], {
      authorName: 'Asha',
      useDefaultCover: true,
    });
    expect(readPodcastMetaCache(['episode'])).toEqual({
      category: 'Community',
      authorName: 'Asha',
      thumbnailUrl: undefined,
      useDefaultCover: true,
    });

    writePodcastMetaCache(['episode'], {
      thumbnailUrl: 'https://cdn.test/new.jpg',
    });
    expect(readPodcastMetaCache(['episode'])).toEqual({
      category: 'Community',
      authorName: 'Asha',
      thumbnailUrl: 'https://cdn.test/new.jpg',
      useDefaultCover: false,
    });
  });

  it('ignores empty entries and skips blank keys', () => {
    writePodcastMetaCache([' ', null], {
      category: '  ',
      authorName: '',
    });
    expect(readPodcastMetaCache([' ', null])).toBeNull();
  });

  it('tolerates malformed stored JSON and storage failures', () => {
    const getItem = jest
      .spyOn(Storage.prototype, 'getItem')
      .mockReturnValueOnce('{broken');
    expect(readPodcastMetaCache(['episode'])).toBeNull();
    expect(getItem).toHaveBeenCalled();

    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    expect(() =>
      writePodcastMetaCache(['episode'], { category: 'Youth' }),
    ).not.toThrow();
  });
});
