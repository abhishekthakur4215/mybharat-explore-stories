import {
  validateWrittenStoryStep,
  type WrittenStoryFormValues,
} from '@/lib/validation/written-story';

const emptyValues: WrittenStoryFormValues = {
  storyType: '',
  title: '',
  shortDescription: '',
  category: '',
  tagCount: 0,
  coverCount: 0,
  authorBioHtml: '',
  authorBioPlain: '',
  bodyHtml: '',
  authorName: '',
  authorType: '',
  state: '',
  district: '',
  publishDate: '',
};

describe('written story multi-step validation integration', () => {
  it('surfaces first-step errors before later steps matter', () => {
    const step1 = validateWrittenStoryStep(1, emptyValues, 'next');
    expect(Object.keys(step1)[0]).toBe('storyType');

    const filledStep1: WrittenStoryFormValues = {
      ...emptyValues,
      storyType: 'Personal Journey',
      title: 'Valid title here',
      shortDescription:
        'A short description that is definitely longer than twenty characters.',
      category: 'Volunteering',
      tagCount: 1,
      coverCount: 0,
    };
    expect(validateWrittenStoryStep(1, filledStep1, 'next')).toEqual({});

    const step2 = validateWrittenStoryStep(2, filledStep1, 'next');
    expect(step2.body).toMatch(/required|at least/i);
  });

  it('publish mode validates all steps together', () => {
    const errors = {
      ...validateWrittenStoryStep(1, emptyValues, 'publish'),
      ...validateWrittenStoryStep(2, emptyValues, 'publish'),
      ...validateWrittenStoryStep(3, emptyValues, 'publish'),
    };
    expect(errors.storyType).toBeTruthy();
    expect(errors.body).toBeTruthy();
    expect(errors.authorName).toBeTruthy();
  });
});
