import { resolveAuthorBioForDisplay } from '@/lib/mappers/author-bio-display';

describe('resolveAuthorBioForDisplay', () => {
  it('shows short bio even when the phrase appears in the article body', () => {
    const bio = 'Basic information required to create the story.';
    const body =
      'Basic information required to create the story. Basic information required to create the story.';
    expect(resolveAuthorBioForDisplay(bio, body)).toBe(bio);
  });

  it('hides bio when it equals the full body text', () => {
    const text = 'Same text repeated as bio and body.';
    expect(resolveAuthorBioForDisplay(text, text)).toBeUndefined();
  });

  it('hides very long bio that matches body prefix', () => {
    const bio = 'A'.repeat(150);
    expect(resolveAuthorBioForDisplay(bio, bio.toLowerCase())).toBeUndefined();
  });
});
