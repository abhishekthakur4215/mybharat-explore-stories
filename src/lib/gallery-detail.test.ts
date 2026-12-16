import {
  getAllGalleryDetailIds,
  getGalleryDetailById,
  getGalleryDetailRoute,
  MAX_GALLERY_ALBUM_PHOTOS,
  MAX_GALLERY_MORE_POSTS,
} from './gallery-detail';

describe('gallery detail data', () => {
  it('returns null for an unknown ID and encodes route IDs', () => {
    expect(getGalleryDetailById('missing')).toBeNull();
    expect(getGalleryDetailRoute('photo album/1')).toBe(
      '/gallery/photo%20album%2F1',
    );
  });

  it('normalizes a known album and caps/deduplicates photos and related posts', () => {
    const id = getAllGalleryDetailIds()[0];
    expect(id).toBeDefined();
    if (!id) return;
    const detail = getGalleryDetailById(id);

    expect(detail).not.toBeNull();
    expect(detail).toMatchObject({ id, title: expect.any(String) });
    expect(detail!.photos.length).toBeLessThanOrEqual(MAX_GALLERY_ALBUM_PHOTOS);
    expect(new Set(detail!.photos.map((photo) => photo.imageSrc)).size).toBe(
      detail!.photos.length,
    );
    expect(detail!.morePosts.length).toBeLessThanOrEqual(MAX_GALLERY_MORE_POSTS);
    expect(detail!.morePosts.some((item) => item.id === id)).toBe(false);
    expect(detail!.likes).toMatch(/Likes$/);
  });
});
