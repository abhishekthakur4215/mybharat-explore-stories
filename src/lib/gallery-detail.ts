import {
  JOURNEY_STORIES,
  type JourneyGalleryPhoto,
  type JourneyItem,
} from '@/data/journeys';

export type GalleryDetailPhoto = JourneyGalleryPhoto;

export type GalleryDetailContent = {
  id: string;
  tags: string[];
  title: string;
  description: string;
  author: string;
  location: string;
  date: string;
  views?: string;
  likes: string;
  photos: GalleryDetailPhoto[];
  morePosts: JourneyItem[];
};

const DEFAULT_GALLERY_DESCRIPTION =
  'Explore how collaborative efforts between diverse groups are fostering unity and driving social progress across regions.';

const DEFAULT_GALLERY_TAGS = [
  'Volunteering',
  'Community Outreach',
  'Fundraising Events',
];

/** Maximum photos rendered inside a gallery album body. */
export const MAX_GALLERY_ALBUM_PHOTOS = 4;

/** Maximum related cards rendered in the "More Posts" grid. */
export const MAX_GALLERY_MORE_POSTS = 4;

export function getGalleryDetailRoute(id: string): string {
  return `/gallery/${encodeURIComponent(id)}`;
}

export function getAllGalleryDetailIds(): string[] {
  return JOURNEY_STORIES.gallery.map((item) => item.id);
}

function formatLikesLabel(likes: string): string {
  const trimmed = likes.trim();
  if (!trimmed) return '0 Likes';
  return trimmed.toLowerCase().includes('like') ? trimmed : `${trimmed} Likes`;
}

function toGalleryDetailPhoto(item: JourneyItem): GalleryDetailPhoto {
  return {
    id: item.id,
    imageSrc: item.imageSrc,
    imageAlt: item.imageAlt,
    caption: item.description?.trim() || item.title,
  };
}

function dedupePhotosBySrc(
  photos: readonly GalleryDetailPhoto[],
  limit: number,
): GalleryDetailPhoto[] {
  const seenSrc = new Set<string>();
  const result: GalleryDetailPhoto[] = [];
  for (const photo of photos) {
    if (!photo.imageSrc || seenSrc.has(photo.imageSrc)) continue;
    seenSrc.add(photo.imageSrc);
    result.push(photo);
    if (result.length >= limit) break;
  }
  return result;
}

function buildAlbumPhotos(
  selected: JourneyItem,
  rotated: readonly JourneyItem[],
): GalleryDetailPhoto[] {
  if (selected.photos?.length) {
    return dedupePhotosBySrc(selected.photos, MAX_GALLERY_ALBUM_PHOTOS);
  }

  // Seed fallback before production Media API: keep the selected cover photo
  // first and fill up to MAX_GALLERY_ALBUM_PHOTOS with distinct CDN images.
  const candidates = [selected, ...rotated.filter((item) => item.id !== selected.id)];
  return dedupePhotosBySrc(
    candidates.map(toGalleryDetailPhoto),
    MAX_GALLERY_ALBUM_PHOTOS,
  );
}

function buildMorePosts(
  selected: JourneyItem,
  rotated: readonly JourneyItem[],
): JourneyItem[] {
  const seenThumbSrc = new Set<string>();
  const morePosts: JourneyItem[] = [];

  for (const item of rotated) {
    if (item.id === selected.id) continue;
    if (!item.imageSrc || seenThumbSrc.has(item.imageSrc)) continue;
    seenThumbSrc.add(item.imageSrc);
    morePosts.push(item);
    if (morePosts.length >= MAX_GALLERY_MORE_POSTS) break;
  }

  return morePosts;
}

/**
 * Gallery album contract (shared by seed data and future Media API mappers):
 * - Each `JourneyItem` in `JOURNEY_STORIES.gallery` is its own standalone
 *   story/album with a unique `id`, `title`, and `imageAlt`.
 * - `photos` contains only the album's own photos (from `selected.photos` when
 *   supplied by the Media API; otherwise a deduped seed fallback capped at
 *   `MAX_GALLERY_ALBUM_PHOTOS`), with the cover photo first.
 * - `morePosts` excludes the current story `id`, dedupes cards by thumbnail
 *   `imageSrc`, and caps at `MAX_GALLERY_MORE_POSTS`.
 */
export function getGalleryDetailById(id: string): GalleryDetailContent | null {
  const items = JOURNEY_STORIES.gallery;
  const selectedIndex = items.findIndex((item) => item.id === id);
  if (selectedIndex === -1) return null;

  const selected = items[selectedIndex];
  const rotated = [
    ...items.slice(selectedIndex),
    ...items.slice(0, selectedIndex),
  ];

  return {
    id: selected.id,
    tags: selected.tags?.length ? selected.tags : DEFAULT_GALLERY_TAGS,
    title: selected.title,
    description: selected.description?.trim() || DEFAULT_GALLERY_DESCRIPTION,
    author: selected.author,
    location: selected.location,
    date: selected.date,
    views: selected.views?.trim() || undefined,
    likes: formatLikesLabel(selected.likes),
    photos: buildAlbumPhotos(selected, rotated),
    morePosts: buildMorePosts(selected, rotated),
  };
}
