import {
  firstErrorField,
  stripHtmlText,
  validateWrittenStoryStep,
  type WrittenStoryFormValues,
} from '@/lib/validation/written-story';

const valid: WrittenStoryFormValues = {
  storyType: 'Article',
  title: 'Valid story title',
  shortDescription: 'A'.repeat(25),
  category: 'Volunteering',
  tagCount: 1,
  coverCount: 1,
  bodyHtml: `<p>${'B'.repeat(50)}</p>`,
  authorName: 'Author',
  authorType: 'Youth',
  state: 'Delhi',
  district: 'New Delhi',
  publishDate: '2026-07-17',
};

describe('stripHtmlText', () => {
  it('strips tags and normalizes whitespace', () => {
    expect(stripHtmlText('<p>Hello&nbsp;<br/>world</p>')).toBe('Hello world');
  });

  it('returns empty for markup-only content', () => {
    expect(stripHtmlText('<p></p>')).toBe('');
  });
});

describe('validateWrittenStoryStep', () => {
  it('requires draft title', () => {
    const errors = validateWrittenStoryStep(1, { ...valid, title: '' }, 'draft');
    expect(errors.title).toMatch(/draft/i);
  });

  it('validates step 1 required fields', () => {
    const errors = validateWrittenStoryStep(
      1,
      {
        ...valid,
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

  it('allows publishing without a cover image', () => {
    expect(
      validateWrittenStoryStep(1, { ...valid, coverCount: 0 }, 'publish'),
    ).toEqual({});
  });

  it('rejects oversized title and short description', () => {
    const errors = validateWrittenStoryStep(
      1,
      {
        ...valid,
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
      { ...valid, bodyHtml: '<p>tiny</p>' },
      'next',
    );
    expect(errors.body).toMatch(/at least 40/);
  });

  it('validates author fields on step 3', () => {
    const errors = validateWrittenStoryStep(
      3,
      {
        ...valid,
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

  it('passes a complete publish payload', () => {
    expect(validateWrittenStoryStep(1, valid, 'publish')).toEqual({});
  });

  it('rejects blocked title and body content', () => {
    expect(
      validateWrittenStoryStep(
        1,
        { ...valid, title: '<script>alert(1)</script>' },
        'next',
      ).title,
    ).toBe('Scripts and unsafe HTML are not allowed.');

    expect(
      validateWrittenStoryStep(
        1,
        {
          ...valid,
          title:
            'div className="ux4g-accordion" export default PlaygroundComponentDemo;',
        },
        'next',
      ).title,
    ).toMatch(/markup/i);

    expect(
      validateWrittenStoryStep(
        2,
        { ...valid, bodyHtml: '<p>ok</p><script>alert(1)</script>' },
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
