import {
  getAllVideoDetailIds,
  getVideoDetailById,
  getVideoDetailRoute,
  MAX_MORE_VIDEOS,
} from './video-detail';

describe('video detail data', () => {
  it('returns null for an unknown ID and encodes route IDs', () => {
    expect(getVideoDetailById('missing')).toBeNull();
    expect(getVideoDetailRoute('video 1/2')).toBe(
      '/videos/video%201%2F2',
    );
  });

  it('returns a known video with bounded related items and display labels', () => {
    const id = getAllVideoDetailIds()[0];
    expect(id).toBeDefined();
    if (!id) return;
    const detail = getVideoDetailById(id);

    expect(detail).not.toBeNull();
    expect(detail).toMatchObject({
      id,
      title: expect.any(String),
      description: expect.any(String),
      aboutParagraphs: expect.any(Array),
    });
    expect(detail!.moreVideos.length).toBeLessThanOrEqual(MAX_MORE_VIDEOS);
    expect(detail!.moreVideos.some((item) => item.id === id)).toBe(false);
    expect(detail!.likes).toMatch(/Likes$/);
  });
});
