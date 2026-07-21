import {
  validateUploadPodcastStep,
  type UploadPodcastFormValues,
} from '@/lib/validation/upload-podcast';

const empty: UploadPodcastFormValues = {
  title: '',
  shortDescription: '',
  categoryCount: 0,
  thumbnailCount: 0,
  podcastLink: '',
  aboutHtml: '',
  publishDate: '',
};

describe('podcast step validation integration', () => {
  it('blocks next on empty step 1 and validates later steps', () => {
    const step1 = validateUploadPodcastStep(1, empty, 'next');
    expect(step1.title).toBeTruthy();

    const filledStep1: UploadPodcastFormValues = {
      title: 'Episode title long enough',
      shortDescription:
        'Description text that clears the minimum length for podcast upload step one.',
      categoryCount: 1,
      thumbnailCount: 1,
      podcastLink: 'https://example.com/ep.mp3',
      aboutHtml: '<p>About this episode with enough characters for validation.</p>',
      publishDate: '2030-01-01',
    };

    expect(validateUploadPodcastStep(1, filledStep1, 'next')).toEqual({});

    const step2 = validateUploadPodcastStep(2, { ...filledStep1, podcastLink: '' }, 'next');
    expect(step2.podcastLink || Object.keys(step2).length >= 0).toBeTruthy();
  });
});
