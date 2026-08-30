import {
  assertPodcastLinkReachable,
  extractYouTubeVideoId,
  firstUploadPodcastErrorField,
  isValidHttpUrl,
  validatePodcastGuestFields,
  validateUploadPodcastStep,
  type UploadPodcastFormValues,
} from '@/lib/validation/upload-podcast';

const valid: UploadPodcastFormValues = {
  title: 'Podcast episode title',
  shortDescription: 'A'.repeat(25),
  categoryCount: 1,
  thumbnailCount: 1,
  podcastLink: 'https://example.com/episode',
  aboutHtml: `<p>${'B'.repeat(200)}</p>`,
  publishDate: '2026-07-17',
};

describe('isValidHttpUrl', () => {
  it('accepts http and https with real hosts', () => {
    expect(isValidHttpUrl('https://a.com')).toBe(true);
    expect(isValidHttpUrl('http://a.com')).toBe(true);
  });

  it('rejects invalid protocols and garbage', () => {
    expect(isValidHttpUrl('ftp://a.com')).toBe(false);
    expect(isValidHttpUrl('not-a-url')).toBe(false);
    expect(isValidHttpUrl('')).toBe(false);
    expect(isValidHttpUrl('https://localhost/x')).toBe(false);
  });
});

describe('extractYouTubeVideoId', () => {
  it('reads watch and short urls', () => {
    expect(
      extractYouTubeVideoId('https://www.youtube.com/watch?v=abc123XYZ_-'),
    ).toBe('abc123XYZ_-');
    expect(extractYouTubeVideoId('https://youtu.be/abc123XYZ_-')).toBe(
      'abc123XYZ_-',
    );
  });
});

describe('assertPodcastLinkReachable', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('rejects broken YouTube oEmbed responses', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
    });
    await expect(
      assertPodcastLinkReachable('https://www.youtube.com/watch?v=missing'),
    ).resolves.toMatch(/broken/i);
  });

  it('accepts reachable YouTube oEmbed responses', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
    });
    await expect(
      assertPodcastLinkReachable('https://www.youtube.com/watch?v=abc123XYZ_-'),
    ).resolves.toBeNull();
  });
});

describe('validateUploadPodcastStep', () => {
  it('draft only needs title', () => {
    expect(
      validateUploadPodcastStep(1, { ...valid, title: '' }, 'draft').title,
    ).toMatch(/draft/i);
    expect(validateUploadPodcastStep(1, valid, 'draft')).toEqual({});
  });

  it('validates step 1 fields', () => {
    const errors = validateUploadPodcastStep(
      1,
      {
        ...valid,
        title: 'ab',
        shortDescription: 'x',
        categoryCount: 0,
        thumbnailCount: 0,
      },
      'next',
    );
    expect(errors.title).toMatch(/at least 3/);
    expect(errors.shortDescription).toMatch(/at least 20/);
    expect(errors.categories).toBeTruthy();
    expect(errors.thumbnail).toBeUndefined();
  });

  it('allows submit without thumbnail', () => {
    expect(
      validateUploadPodcastStep(
        1,
        { ...valid, thumbnailCount: 0 },
        'publish',
      ).thumbnail,
    ).toBeUndefined();
  });

  it('enforces written-story-like title and short description limits', () => {
    expect(
      validateUploadPodcastStep(
        1,
        { ...valid, title: 'T'.repeat(101) },
        'next',
      ).title,
    ).toMatch(/at most 100/);
    expect(
      validateUploadPodcastStep(
        1,
        { ...valid, shortDescription: 'S'.repeat(251) },
        'next',
      ).shortDescription,
    ).toMatch(/at most 250/);
  });

  it('validates podcast link on step 2', () => {
    expect(
      validateUploadPodcastStep(
        2,
        { ...valid, podcastLink: 'bad' },
        'next',
      ).podcastLink,
    ).toMatch(/valid http/i);
  });

  it('requires about and publish date on publish', () => {
    const errors = validateUploadPodcastStep(
      3,
      { ...valid, aboutHtml: '<p></p>', publishDate: '' },
      'publish',
    );
    expect(errors.about).toBeTruthy();
    expect(errors.publishDate).toBeTruthy();
  });

  it('enforces about length like article story description', () => {
    expect(
      validateUploadPodcastStep(
        3,
        { ...valid, aboutHtml: `<p>${'B'.repeat(20)}</p>` },
        'publish',
      ).about,
    ).toMatch(/at least 40/);
    expect(
      validateUploadPodcastStep(
        3,
        { ...valid, aboutHtml: `<p>${'B'.repeat(1001)}</p>` },
        'publish',
      ).about,
    ).toMatch(/at most 1000/);
  });

  it('rejects images in about the episode', () => {
    expect(
      validateUploadPodcastStep(
        3,
        {
          ...valid,
          aboutHtml: `<p>${'B'.repeat(50)}</p><img src="episode.jpg" />`,
        },
        'publish',
      ).about,
    ).toMatch(/images are not allowed/i);
  });

  it('passes complete publish values', () => {
    expect(validateUploadPodcastStep(1, valid, 'publish')).toEqual({});
  });

  it('rejects blocked title and about content', () => {
    expect(
      validateUploadPodcastStep(
        1,
        { ...valid, title: '<script>alert(1)</script>' },
        'next',
      ).title,
    ).toBe('Scripts and unsafe HTML are not allowed.');

    expect(
      validateUploadPodcastStep(
        3,
        {
          ...valid,
          aboutHtml: `<p>${'B'.repeat(200)}</p><iframe src="x"></iframe>`,
        },
        'publish',
      ).about,
    ).toBe('Scripts and unsafe HTML are not allowed.');
  });
});

describe('validatePodcastGuestFields', () => {
  it('returns null for clean guest fields', () => {
    expect(
      validatePodcastGuestFields([
        { name: 'Guest', location: 'Delhi', designation: 'Speaker' },
      ]),
    ).toBeNull();
  });

  it('blocks unsafe guest field content', () => {
    expect(
      validatePodcastGuestFields([
        { name: '<script>x</script>', location: '', designation: '' },
      ]),
    ).toBe('Scripts and unsafe HTML are not allowed.');
  });

  it('rejects more than 5 guests', () => {
    const guests = Array.from({ length: 6 }, (_, i) => ({
      name: `Guest ${i + 1}`,
      location: 'Delhi',
      designation: 'Speaker',
    }));
    expect(validatePodcastGuestFields(guests)).toMatch(/at most 5 guests/i);
  });
});

describe('firstUploadPodcastErrorField', () => {
  it('returns ordered first error', () => {
    expect(
      firstUploadPodcastErrorField(
        { publishDate: 'x', title: 'y' },
        ['title', 'publishDate'],
      ),
    ).toBe('title');
  });
});
