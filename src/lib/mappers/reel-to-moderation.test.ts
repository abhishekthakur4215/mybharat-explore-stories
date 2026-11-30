import {
  mapReelItemToDetailContent,
  mapReelToModerationRow,
  reelStatusDisplayLabel,
} from './reel-to-moderation';

describe('reel-to-moderation', () => {
  it('maps reel statuses to moderation labels', () => {
    expect(reelStatusDisplayLabel('PUBLISHED')).toBe('Approved');
    expect(reelStatusDisplayLabel('PENDING')).toBe('Pending');
    expect(reelStatusDisplayLabel('REJECTED')).toBe('Rejected');
    expect(reelStatusDisplayLabel('UNPUBLISHED')).toBe('Unpublished');
    expect(reelStatusDisplayLabel('DRAFT')).toBe('Draft');
  });

  it('maps a reel list item to a moderation row with review href', () => {
    const row = mapReelToModerationRow({
      id: '42',
      title: 'Youth reel',
      status: 'PENDING',
      creator_name: 'Asha',
      creator_type: 'MY_BHARAT_VOLUNTEER',
      created_at: '2026-03-10T10:00:00+05:30',
    });

    expect(row).toMatchObject({
      id: 'reel-42',
      sourceId: '42',
      title: 'Youth reel',
      contentType: 'reel',
      typeLabel: 'Reel',
      submittedBy: 'Asha',
      userType: 'Volunteer',
      queue: 'pending',
      statusDisplay: 'Pending',
      reviewHref: '/review-submission/reel/42',
    });
  });

  it('returns null when id or title is missing', () => {
    expect(mapReelToModerationRow({ id: '', title: 'x' })).toBeNull();
    expect(mapReelToModerationRow({ id: '1', title: '' })).toBeNull();
  });

  it('maps a reel item to detail preview content with video', () => {
    const detail = mapReelItemToDetailContent({
      id: '9',
      title: 'Campus moment',
      description: 'Short clip\n\nLong about this reel.',
      thumbnail_url: 'https://cdn.test/thumb.jpg',
      video_url: 'https://cdn.test/reel.mp4',
      video_source: 'UPLOAD',
      status: 'PENDING',
      creator_name: 'Riya',
      category_name: 'Volunteering',
    });

    expect(detail).toMatchObject({
      id: '9',
      type: 'podcast',
      typeLabel: 'Reel',
      title: 'Campus moment',
      description: 'Short clip',
      body: ['Long about this reel.'],
      author: 'Riya',
      tag: 'Volunteering',
      imageSrc: 'https://cdn.test/thumb.jpg',
      videoSrc: 'https://cdn.test/reel.mp4',
      videoType: 'file',
      heroMediaType: 'video',
    });
  });

  it('repairs thumbnail URLs missing a dot before the extension', () => {
    const detail = mapReelItemToDetailContent({
      id: '11',
      title: 'Broken thumb',
      description: 'Short',
      thumbnail_url:
        'https://cdn-beta.mybharats.in/reels/blog19_1795674935png',
      video_url: 'https://cdn.test/reel.mp4',
      video_source: 'UPLOAD',
    });

    // Dot-less key is the real object (dotted URL 403s on the CDN) — keep as-is.
    expect(detail?.imageSrc).toBe(
      'https://cdn-beta.mybharats.in/reels/blog19_1795674935png',
    );
  });

  it('maps rich long_description HTML onto bodyHtml', () => {
    const detail = mapReelItemToDetailContent({
      id: '10',
      title: 'HTML about',
      description: 'Short intro',
      long_description: '<h2>Beginning of Journey</h2><p>Story body</p>',
      thumbnail_url: 'https://cdn.test/thumb.jpg',
      video_url: 'https://cdn.test/reel.mp4',
      video_source: 'UPLOAD',
    });

    expect(detail).toMatchObject({
      description: 'Short intro',
      body: [],
      bodyHtml: '<h2>Beginning of Journey</h2><p>Story body</p>',
    });
  });
});
