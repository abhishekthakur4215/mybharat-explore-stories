import {
  firstErrorField,
  stripHtmlText,
  validateWrittenStoryStep,
  type WrittenStoryFormValues,
} from '@/lib/validation/written-story';

const validArticle: WrittenStoryFormValues = {
  storyType: 'Article',
  title: 'Valid story title',
  shortDescription: 'A'.repeat(25),
  category: 'Volunteering',
  tagCount: 1,
  coverCount: 1,
  authorBioHtml: '',
  bodyHtml: `<p>${'B'.repeat(50)}</p>`,
  authorName: 'Author',
  authorType: 'Youth',
  state: 'Delhi',
  district: 'New Delhi',
  publishDate: '2026-07-17',
};

const validBlog: WrittenStoryFormValues = {
  storyType: 'Blog',
  title: 'Valid blog title',
  shortDescription: '',
  category: 'Volunteering',
  tagCount: 0,
  coverCount: 1,
  authorBioHtml: '',
  bodyHtml: `<p>${'B'.repeat(50)}</p>`,
  authorName: 'Author',
  authorType: '',
  state: 'Delhi',
  district: 'New Delhi',
  publishDate: '2026-08-10',
};

describe('stripHtmlText', () => {
  it('strips tags and normalizes whitespace', () => {
    expect(stripHtmlText('<p>Hello&nbsp;<br/>world</p>')).toBe('Hello world');
  });

  it('returns empty for markup-only content', () => {
    expect(stripHtmlText('<p></p>')).toBe('');
    expect(stripHtmlText('<p></p>')).toBe('');
  });
});

describe('validateWrittenStoryStep', () => {
  it('requires draft title', () => {
    const errors = validateWrittenStoryStep(
      1,
      { ...validArticle, title: '' },
      'draft',
    );
    expect(errors.title).toMatch(/draft/i);
  });

  it('validates article step 1 required fields', () => {
    const errors = validateWrittenStoryStep(
      1,
      {
        ...validArticle,
        title: 'ab',
        shortDescription: 'short',
        category: '',
        tagCount: 0,
        coverCount: 0,
      },
      'next',
    );
    expect(errors.title).toMatch(/at least 3/);
    expect(errors.shortDescription).toMatch(/at least 20/);
    expect(errors.category).toBeTruthy();
    expect(errors.tags).toBeTruthy();
    expect(errors.cover).toBeUndefined();
  });

  it('allows publishing an article without a cover image', () => {
    expect(
      validateWrittenStoryStep(1, { ...validArticle, coverCount: 0 }, 'publish'),
    ).toEqual({});
  });

  it('skips short description and tags for blog step 1', () => {
    const errors = validateWrittenStoryStep(1, validBlog, 'next');
    expect(errors.shortDescription).toBeUndefined();
    expect(errors.tags).toBeUndefined();
    expect(errors).toEqual({});
  });

  it('allows publishing a blog without a cover image', () => {
    expect(
      validateWrittenStoryStep(1, { ...validBlog, coverCount: 0 }, 'publish'),
    ).toEqual({});
  });

  it('validates optional author bio max length for blog', () => {
    const errors = validateWrittenStoryStep(
      1,
      {
        ...validBlog,
        authorBioHtml: `<p>${'X'.repeat(501)}</p>`,
      },
      'next',
    );
    expect(errors.authorBio).toMatch(/at most 500/);
  });

  it('rejects oversized title and short description for article', () => {
    const errors = validateWrittenStoryStep(
      1,
      {
        ...validArticle,
        title: 'T'.repeat(201),
        shortDescription: 'D'.repeat(2001),
      },
      'next',
    );
    expect(errors.title).toMatch(/at most 200/);
    expect(errors.shortDescription).toMatch(/at most 2000/);
  });

  it('validates body length on step 2', () => {
    const errors = validateWrittenStoryStep(
      2,
      { ...validArticle, bodyHtml: '<p>tiny</p>' },
      'next',
    );
    expect(errors.body).toMatch(/at least 40/);
  });

  it('validates author fields on article step 3', () => {
    const errors = validateWrittenStoryStep(
      3,
      {
        ...validArticle,
        authorName: '',
        authorType: '',
        state: '',
        district: '',
        publishDate: '',
      },
      'next',
    );
    expect(errors.authorName).toBeTruthy();
    expect(errors.authorType).toBeTruthy();
    expect(errors.state).toBeTruthy();
    expect(errors.district).toBeTruthy();
    expect(errors.publishDate).toBeTruthy();
  });

  it('skips author type for blog step 3', () => {
    const errors = validateWrittenStoryStep(
      3,
      { ...validBlog, authorType: '' },
      'next',
    );
    expect(errors.authorType).toBeUndefined();
    expect(errors).toEqual({});
  });

  it('skips state and district for blog step 3', () => {
    const errors = validateWrittenStoryStep(
      3,
      { ...validBlog, state: '', district: '' },
      'publish',
    );
    expect(errors.state).toBeUndefined();
    expect(errors.district).toBeUndefined();
    expect(errors).toEqual({});
  });

  it('passes a complete publish payload for article', () => {
    expect(validateWrittenStoryStep(1, validArticle, 'publish')).toEqual({});
  });

  it('passes a complete publish payload for blog', () => {
    expect(validateWrittenStoryStep(1, validBlog, 'publish')).toEqual({});
  });

  it('rejects blocked title and body content', () => {
    expect(
      validateWrittenStoryStep(
        1,
        { ...validArticle, title: '<script>alert(1)</script>' },
        'next',
      ).title,
    ).toBe('Scripts and unsafe HTML are not allowed.');

    expect(
      validateWrittenStoryStep(
        1,
        {
          ...validArticle,
          title:
            'div className="ux4g-accordion" export default PlaygroundComponentDemo;',
        },
        'next',
      ).title,
    ).toMatch(/markup/i);

    expect(
      validateWrittenStoryStep(
        2,
        { ...validArticle, bodyHtml: '<p>ok</p><script>alert(1)</script>' },
        'next',
      ).body,
    ).toBe('Scripts and unsafe HTML are not allowed.');
  });
});

describe('firstErrorField', () => {
  it('returns first field in order', () => {
    expect(
      firstErrorField({ category: 'x', title: 'y' }, ['title', 'category']),
    ).toBe('title');
  });

  it('returns null when empty', () => {
    expect(firstErrorField({}, ['title'])).toBeNull();
  });
});
