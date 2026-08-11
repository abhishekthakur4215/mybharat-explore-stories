import { getChangeArticleExtras, getDetailBody } from '@/data/detail-pages';
import { publicBlogRouteSegment } from '@/lib/api/blog-config';
import { isStaticStorySlug } from '@/lib/id-crypto';
import { FEATURED_STORIES } from '@/data/featured-stories';
import type { JourneyItem } from '@/data/journeys';
import { COMMUNITY_MOMENTS } from '@/data/moments';
import { PODCAST_EPISODES } from '@/data/podcasts';
import {
  CHANGE_STORY_FEATURED,
  CHANGE_STORY_SIDE,
} from '@/data/stories-creating-change';
import type {
  BreadcrumbLabels,
  DetailContentType,
  DetailPageContent,
} from '@/types/detail';

const BREADCRUMBS: Record<DetailContentType, BreadcrumbLabels> = {
  story: {
    section: 'Featured Youth Stories',
    sectionHref: '/#featured-stories',
  },
  podcast: {
    section: 'Podcasts of Young India',
    sectionHref: '/#podcasts-section',
  },
  change: {
    section: 'Stories Creating Change',
    sectionHref: '/#stories-creating-change',
  },
  moment: {
    section: 'Success Stories',
    sectionHref: '/#moments-section',
  },
};

function relatedIds(type: DetailContentType, id: string, allIds: string[]): string[] {
  return allIds.filter((itemId) => itemId !== id).slice(0, 3);
}

function buildStoryContent(): DetailPageContent[] {
  const ids = FEATURED_STORIES.map((s) => s.id);
  return FEATURED_STORIES.map((story) => ({
    id: story.id,
    type: 'story' as const,
    tag: story.tag,
    title: story.title,
    description: story.description,
    body: getDetailBody('story', story.id, story.description, story.title),
    author: story.author,
    location: story.location,
    date: story.date,
    likes: story.likes,
    imageSrc: story.imageSrc,
    imageAlt: story.imageAlt,
    heroMediaType: 'image' as const,
    relatedIds: relatedIds('story', story.id, ids),
  }));
}

const PODCAST_GUESTS: Record<string, DetailPageContent['guests']> = {
  'my-journey': [
    {
      name: 'Taran Soni',
      location: 'Assam',
      role: 'Youth Volunteer',
      imageSrc: '/images/podcasts/podcast-2.jpg',
      imageAlt: 'Taran Soni',
    },
    {
      name: 'Sakshi Pandey',
      location: 'Chattisgarh',
      role: 'Community Organizer',
      imageSrc: '/images/podcasts/podcast-3.jpg',
      imageAlt: 'Sakshi Pandey',
    },
    {
      name: 'Liam Nguyen',
      location: 'J&K',
      role: 'Environmental Advocate',
      imageSrc: '/images/podcasts/podcast-1.jpg',
      imageAlt: 'Liam Nguyen',
    },
  ],
};

function buildPodcastContent(): DetailPageContent[] {
  const ids = PODCAST_EPISODES.map((p) => p.id);
  return PODCAST_EPISODES.map((podcast) => ({
    id: podcast.id,
    type: 'podcast' as const,
    tag: 'Podcast',
    tags: podcast.tags,
    title: podcast.title,
    description: podcast.description,
    summaryTitle: podcast.summaryTitle,
    body: getDetailBody('podcast', podcast.id, podcast.description, podcast.title),
    author: 'MY Bharat Podcast',
    location: 'India',
    date: podcast.date,
    likes: podcast.likes,
    views: podcast.views,
    duration: podcast.duration,
    episode: podcast.episode,
    guests: PODCAST_GUESTS[podcast.id],
    imageSrc: podcast.imageSrc,
    imageAlt: podcast.imageAlt,
    heroMediaType: 'video' as const,
    relatedIds: relatedIds('podcast', podcast.id, ids),
  }));
}

function buildChangeContent(): DetailPageContent[] {
  const large = {
    ...CHANGE_STORY_FEATURED,
    changeVariant: 'large' as const,
  };
  const side = CHANGE_STORY_SIDE.map((story) => ({
    ...story,
    changeVariant: story.variant === 'lavender' ? ('lavender' as const) : ('blue' as const),
  }));
  const all = [large, ...side];
  const ids = all.map((s) => s.id);

  return all.map((story) => {
    const extras = getChangeArticleExtras(story.id);

    return {
      id: story.id,
      type: 'change' as const,
      tag: story.tag,
      tags: extras?.tags ?? [story.tag],
      title: story.title,
      description: story.description,
      summaryTitle: extras?.summaryTitle,
      body: extras?.introParagraphs ?? getDetailBody('change', story.id, story.description, story.title),
      articleSections: extras?.sections,
      inlineImagePairs: extras?.inlineImagePairs,
      author: story.author,
      location: story.location,
      date: extras ? '15 July, 2026' : story.date,
      likes: story.likes,
      readTime: extras?.readTime,
      views: extras?.views,
      imageSrc: story.imageSrc,
      imageAlt: story.imageAlt,
      heroMediaType: 'image' as const,
      changeVariant: story.changeVariant,
      relatedIds: relatedIds('change', story.id, ids),
    };
  });
}

function buildMomentContent(): DetailPageContent[] {
  const ids = COMMUNITY_MOMENTS.map((m) => m.id);
  return COMMUNITY_MOMENTS.map((moment) => ({
    id: moment.id,
    type: 'moment' as const,
    tag: moment.tag,
    tags: moment.tags ?? [moment.tag],
    title: moment.title,
    description:
      moment.description ??
      `${moment.title} — a short video moment from ${moment.author}, ${moment.location}.`,
    body: getDetailBody(
      'moment',
      moment.id,
      `Watch how ${moment.author} from ${moment.location} shares their MY Bharat experience in this short reel.`,
      moment.title,
    ),
    author: moment.author,
    location: moment.location,
    date: moment.date ?? '15 July, 2026',
    likes: moment.likes,
    views: moment.views,
    duration: moment.duration,
    imageSrc: moment.imageSrc,
    imageAlt: moment.imageAlt,
    heroMediaType: 'reel' as const,
    relatedIds: relatedIds('moment', moment.id, ids),
  }));
}

const CONTENT_BY_TYPE: Record<DetailContentType, DetailPageContent[]> = {
  story: buildStoryContent(),
  podcast: buildPodcastContent(),
  change: buildChangeContent(),
  moment: buildMomentContent(),
};

export function getBreadcrumbLabels(type: DetailContentType): BreadcrumbLabels {
  return BREADCRUMBS[type];
}

export function getAllDetailIds(type: DetailContentType): string[] {
  return CONTENT_BY_TYPE[type].map((item) => item.id);
}

export function getDetailByTypeAndId(
  type: DetailContentType,
  id: string,
): DetailPageContent | null {
  return CONTENT_BY_TYPE[type].find((item) => item.id === id) ?? null;
}

export function getRelatedContent(
  type: DetailContentType,
  ids: string[],
): DetailPageContent[] {
  return ids
    .map((itemId) => getDetailByTypeAndId(type, itemId))
    .filter((item): item is DetailPageContent => item !== null);
}

export function getDetailRoute(type: DetailContentType, id: string): string {
  const routes: Record<DetailContentType, string> = {
    story: 'stories',
    podcast: 'podcasts',
    change: 'change',
    moment: 'moments',
  };

  if (type === 'story') {
    if (isStaticStorySlug(id)) {
      return `/stories/${encodeURIComponent(id)}`;
    }
    return `/stories/${publicBlogRouteSegment(id)}`;
  }

  // App-router path only — Next `basePath` (/success-stories) is added automatically.
  return `/${routes[type]}/${encodeURIComponent(id)}`;
}

export function podcastDetailToJourneyItem(content: DetailPageContent): JourneyItem {
  return {
    id: content.id,
    tags: content.tags,
    title: content.title,
    description: content.description,
    author: content.author,
    location: content.location,
    date: content.date,
    likes: content.likes,
    views: content.views,
    duration: content.duration,
    imageSrc: content.imageSrc,
    imageAlt: content.imageAlt,
    href: getDetailRoute('podcast', content.id),
  };
}
