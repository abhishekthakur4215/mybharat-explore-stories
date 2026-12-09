import { JOURNEY_STORIES, type JourneyItem } from '@/data/journeys';

export type VideoDetailContent = {
  id: string;
  tags: string[];
  title: string;
  description: string;
  author: string;
  location: string;
  date: string;
  duration?: string;
  views?: string;
  likes: string;
  imageSrc: string;
  imageAlt: string;
  videoSrc?: string;
  aboutParagraphs: string[];
  moreVideos: JourneyItem[];
};

const DEFAULT_VIDEO_DESCRIPTION =
  'An inspiring account of community members coming together to lead awareness drives and foster positive social change.';

const DEFAULT_VIDEO_TAGS = [
  'Volunteering',
  'Youth Leadership',
  'Community Awareness',
];

const DEFAULT_ABOUT_PARAGRAPHS = [
  'In this video, we explore the inspiring journey of young individuals who transformed their ideas into meaningful initiatives with the support of MY Bharat. The discussion highlights their experiences, challenges, and the opportunities that helped them contribute towards society.',
  'Through real conversations and personal experiences, this episode showcases how youth participation, innovation, and community engagement can bring positive change at the local and national level.',
];

/** Maximum related cards rendered in the "More Videos" grid. */
export const MAX_MORE_VIDEOS = 4;

export function getVideoDetailRoute(id: string): string {
  return `/videos/${encodeURIComponent(id)}`;
}

export function getAllVideoDetailIds(): string[] {
  return JOURNEY_STORIES.videos.map((item) => item.id);
}

function formatWatchLabel(duration?: string): string | undefined {
  const trimmed = duration?.trim();
  if (!trimmed) return undefined;
  return /watch/i.test(trimmed) ? trimmed : `${trimmed} Watch`;
}

function formatLikesLabel(likes: string): string {
  const trimmed = likes.trim();
  if (!trimmed) return '0 Likes';
  return trimmed.toLowerCase().includes('like') ? trimmed : `${trimmed} Likes`;
}

function buildMoreVideos(
  selected: JourneyItem,
  rotated: readonly JourneyItem[],
): JourneyItem[] {
  const seenThumbSrc = new Set<string>();
  const related: JourneyItem[] = [];

  for (const item of rotated) {
    if (item.id === selected.id) continue;
    if (!item.imageSrc || seenThumbSrc.has(item.imageSrc)) continue;
    seenThumbSrc.add(item.imageSrc);
    related.push(item);
    if (related.length >= MAX_MORE_VIDEOS) break;
  }

  return related;
}

/**
 * Resolves a Video detail page payload by `JourneyItem.id`.
 * `moreVideos` excludes the current video id, dedupes thumbnails, and caps at
 * `MAX_MORE_VIDEOS`.
 */
export function getVideoDetailById(id: string): VideoDetailContent | null {
  const items = JOURNEY_STORIES.videos;
  const selectedIndex = items.findIndex((item) => item.id === id);
  if (selectedIndex === -1) return null;

  const selected = items[selectedIndex];
  const rotated = [
    ...items.slice(selectedIndex),
    ...items.slice(0, selectedIndex),
  ];

  const tags = selected.tags?.length
    ? selected.tags
    : selected.tag
      ? [selected.tag, ...DEFAULT_VIDEO_TAGS.filter((t) => t !== selected.tag)]
      : DEFAULT_VIDEO_TAGS;

  return {
    id: selected.id,
    tags: tags.slice(0, 3),
    title: selected.title,
    description: selected.description ?? DEFAULT_VIDEO_DESCRIPTION,
    author: selected.author,
    location: selected.location,
    date: selected.date,
    duration: formatWatchLabel(selected.duration),
    views: selected.views ?? ' ',
    likes: formatLikesLabel(selected.likes),
    imageSrc: selected.imageSrc,
    imageAlt: selected.imageAlt,
    videoSrc: selected.videoSrc,
    aboutParagraphs: selected.aboutParagraphs?.length
      ? selected.aboutParagraphs
      : DEFAULT_ABOUT_PARAGRAPHS,
    moreVideos: buildMoreVideos(selected, rotated),
  };
}
