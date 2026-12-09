import {
  mapStoredMediaToAdminStoryRow,
  mapStoredMediaToGalleryDetail,
  mapStoredMediaToVideoDetail,
  saveStoredMediaItem,
} from '@/lib/admin/media-local-store';
import { buildAdminStoryViewHref } from '@/lib/mappers/article-to-admin-row';

describe('media-local-store detail mappers', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('builds /gallery view href and GalleryDetailContent for image_gallery media', () => {
    const item = saveStoredMediaItem({
      mediaType: 'image_gallery',
      title: 'success',
      description: 'Community rally photos',
      categories: ['Volunteering'],
      tags: ['NSS'],
      files: [{ id: 'f1', name: 'Event.jpg', sizeLabel: '1.0 MB' }],
      creatorName: 'Sneha Verma',
      creatorType: 'MY Bharat Volunteer',
      state: '5',
      district: '101',
      publishDate: '2026-12-08',
      status: 'Pending',
      authorUserId: '42',
    });

    const row = mapStoredMediaToAdminStoryRow(item);
    expect(buildAdminStoryViewHref(row)).toBe(
      `/gallery/${encodeURIComponent(item.id)}?from=management&type=media`,
    );

    const detail = mapStoredMediaToGalleryDetail(item);
    expect(detail.title).toBe('success');
    expect(detail.tags).toEqual(['Volunteering', 'NSS']);
    expect(detail.photos).toHaveLength(1);
    expect(detail.views).toBe(' ');
  });

  it('builds /videos view href and VideoDetailContent for video_gallery media', () => {
    const item = saveStoredMediaItem({
      mediaType: 'video_gallery',
      title: 'Youth Video',
      description: 'Video highlights',
      categories: ['Volunteering'],
      tags: ['NYV'],
      files: [],
      videoSource: 'url',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      videoCreatorName: 'Sneha Verma',
      creatorLocation: 'New Delhi',
      creatorName: 'Aishwarya singh',
      creatorType: 'MY Bharat Volunteer',
      state: '5',
      district: '101',
      publishDate: '2026-12-08',
      status: 'Pending',
      authorUserId: '42',
    });

    const row = mapStoredMediaToAdminStoryRow(item);
    expect(buildAdminStoryViewHref(row)).toBe(
      `/videos/${encodeURIComponent(item.id)}?from=management&type=media`,
    );

    const detail = mapStoredMediaToVideoDetail(item);
    expect(detail.title).toBe('Youth Video');
    expect(detail.videoSrc).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(detail.author).toBe('Sneha Verma');
    expect(detail.location).toBe('New Delhi');
    expect(detail.views).toBe(' ');
  });
});
