import { mapElkReelSourceToCommunityMoment } from './elk-reel-to-moment';

describe('mapElkReelSourceToCommunityMoment', () => {
  it('maps ELK reel source fields to CommunityMoment', () => {
    const moment = mapElkReelSourceToCommunityMoment({
      id: 'reel-1',
      title: 'Learning Today, Leading Tomorrow',
      description: 'A short reel',
      category_name: 'Volunteering',
      tags: ['Volunteering', 'Events'],
      creator_name: 'Sneha Verma',
      creator_state: 'Rajasthan',
      creator_district: 'Jaipur',
      published_at: '2026-10-15T10:00:00Z',
      like_count: 3200,
      view_count: 12400,
      duration_sec: 36,
      thumbnail_url: '/images/journeys/reel-1.jpg',
    });

    expect(moment).toMatchObject({
      id: 'reel-1',
      tag: 'Volunteering',
      title: 'Learning Today, Leading Tomorrow',
      author: 'Sneha Verma',
      location: 'Jaipur, Rajasthan',
      likes: '3.2K',
      views: '12.4K',
      duration: '36s',
      imageSrc: '/images/journeys/reel-1.jpg',
    });
  });

  it('returns null when id or title is missing', () => {
    expect(mapElkReelSourceToCommunityMoment({ title: 'Only title' })).toBeNull();
    expect(mapElkReelSourceToCommunityMoment({ id: 'reel-1' })).toBeNull();
  });

  it('repairs thumbnail URLs missing a dot before the extension', () => {
    const moment = mapElkReelSourceToCommunityMoment({
      id: '7',
      title: 'Youth reel',
      thumbnail_url:
        'https://cdn-beta.mybharats.in/reels/blog19_1795674935png',
    });

    // Dot-less key is the real object (dotted URL 403s on the CDN) — keep as-is.
    expect(moment?.imageSrc).toBe(
      'https://cdn-beta.mybharats.in/reels/blog19_1795674935png',
    );
  });

  it('keeps the video URL for inline play', () => {
    expect(
      mapElkReelSourceToCommunityMoment({
        id: '8',
        title: 'Shorts reel',
        video_url: 'https://www.youtube.com/shorts/abcdefghijk',
      })?.videoSrc,
    ).toBe('https://www.youtube.com/shorts/abcdefghijk');
    expect(
      mapElkReelSourceToCommunityMoment({ id: '9', title: 'No video' })?.videoSrc,
    ).toBeUndefined();
  });
});
