import {
  buildSocialShareText,
  getSocialShareUrl,
  stripShareUrlQuery,
} from './social-share-urls';

describe('social-share-urls', () => {
  it('strips query and hash from the shared page URL', () => {
    expect(
      stripShareUrlQuery(
        'https://yuva.test/success-stories/stories/abc/?from=management&type=written#top',
      ),
    ).toBe('https://yuva.test/success-stories/stories/abc/');
  });

  it('joins title and description for WhatsApp / Facebook quote', () => {
    expect(buildSocialShareText('Yoga camp', 'Youth lead a village session.')).toBe(
      'Yoga camp\n\nYouth lead a village session.',
    );
  });

  it('builds WhatsApp text with title, description, and URL', () => {
    const url = getSocialShareUrl(
      'whatsapp',
      'https://app.test/stories/1?from=management',
      'Yoga camp',
      'Youth lead a village session.',
    );
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain('Yoga camp');
    expect(decoded).toContain('Youth lead a village session.');
    expect(decoded).toContain('https://app.test/stories/1');
    expect(decoded).not.toContain('from=management');
  });

  it('builds Facebook share with quote and LinkedIn with URL only', () => {
    const facebook = getSocialShareUrl(
      'facebook',
      'https://app.test/articles/2',
      'Title',
      'Summary',
    );
    expect(facebook).toContain('facebook.com/sharer');
    expect(facebook).toContain('quote=');
    expect(decodeURIComponent(facebook)).toContain('Summary');

    const linkedin = getSocialShareUrl(
      'linkedin',
      'https://app.test/articles/2?x=1',
      'Title',
      'Summary',
    );
    expect(linkedin).toContain('linkedin.com/sharing/share-offsite');
    expect(linkedin).toContain(encodeURIComponent('https://app.test/articles/2'));
    expect(linkedin).not.toContain('x=1');
  });
});
