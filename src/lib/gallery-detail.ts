import { JOURNEY_STORIES, type JourneyItem } from '@/data/journeys';

export type GalleryDetailPhoto = {
  id: string;
  imageSrc: string;
  imageAlt: string;
  caption: string;
};

export type GalleryDetailContent = {
  id: string;
  tags: string[];
  title: string;
  description: string;
  author: string;
  location: string;
  date: string;
  views: string;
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

/**
 * Builds the Photo Gallery detail payload for `id`, placing the clicked photo
 * first in `photos` followed by other distinct gallery photos.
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

  // Keep the clicked photo first, then include distinct photos from the album.
  const seenSrc = new Set<string>([selected.imageSrc]);
  const orderedItems: JourneyItem[] = [selected];

  for (const item of rotated) {
    if (item.id === selected.id) continue;
    if (seenSrc.has(item.imageSrc)) continue;
    seenSrc.add(item.imageSrc);
    orderedItems.push(item);
  }

  return {
    id: selected.id,
    tags: selected.tags?.length ? selected.tags : DEFAULT_GALLERY_TAGS,
    title: selected.title,
    description: selected.description?.trim() || DEFAULT_GALLERY_DESCRIPTION,
    author: selected.author,
    location: selected.location,
    date: selected.date,
    views: selected.views?.trim() || '12.4K Views',
    likes: formatLikesLabel(selected.likes),
    photos: orderedItems.map(toGalleryDetailPhoto),
    morePosts: items,
  };
}
