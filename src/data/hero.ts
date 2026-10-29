import { getCdnAssetUrl } from '@/utils/cdn';

export const HERO_CONTENT = {
  titlePrefix: 'Inspiring Stories of',
  titleHighlight: 'Young India',
  description:
    'Discover the journeys of young changemakers, volunteers, and innovators who are transforming communities through opportunities, initiatives, and experiences powered by MY Bharat.',
  primaryCta: 'Explore Stories',
  /** Scroll target: Journeys That Inspire a Billion Dreams */
  primaryCtaHref: '#journeys-section',
  secondaryCta: 'Share Your Story',
  secondaryCtaHref: '/my-stories',
} as const;

export const HERO_COLLAGE_IMAGES = [
  {
    src: getCdnAssetUrl('hero/collage-1.jpg'),
    alt: 'Young volunteers sitting together outdoors',
    height: 395,
    width: 330,
    radius: 12,
  },
  {
    src: getCdnAssetUrl('hero/collage-2.jpg'),
    alt: 'Group of young women smiling together',
    height: 287,
    width: 330,
    radius: 10,
  },
  {
    src: getCdnAssetUrl('hero/collage-3.jpg'),
    alt: 'Young women in traditional attire',
    height: 200,
    width: 330,
    radius: 10,
  },
  {
    src: getCdnAssetUrl('hero/collage-4.jpg'),
    alt: 'Youth collaborating at a community event',
    height: 287,
    width: 330,
    radius: 10,
  },
  {
    src: getCdnAssetUrl('hero/collage-5.jpg'),
    alt: 'Young people sharing ideas and laughing',
    height: 401,
    width: 330,
    radius: 10,
  },
] as const;
