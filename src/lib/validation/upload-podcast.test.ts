import {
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
  aboutHtml: `<p>${'B'.repeat(50)}</p>`,
  publishDate: '2026-07-17',
};

describe('isValidHttpUrl', () => {
  it('accepts http and https', () => {
    expect(isValidHttpUrl('https://a.com')).toBe(true);
    expect(isValidHttpUrl('http://a.com')).toBe(true);
  });

  it('rejects invalid protocols and garbage', () => {
    expect(isValidHttpUrl('ftp://a.com')).toBe(false);
    expect(isValidHttpUrl('not-a-url')).toBe(false);
    expect(isValidHttpUrl('')).toBe(false);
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
    expect(errors.thumbnail).toBeTruthy();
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
          aboutHtml: `<p>${'B'.repeat(50)}</p><iframe src="x"></iframe>`,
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
