import { buildWrittenStoryCreateHref } from '@/lib/admin/edit-hrefs';

export type AdminCreateType = 'written' | 'podcast' | 'reel' | 'media';

export type AdminCreateOption = {
  id: AdminCreateType;
  title: string;
  description: string;
  actionLabel: string;
  href: string;
};

/** Routes under `(admin)` — URL has no `admin` segment. */
export const ADMIN_CREATE_ROUTES = {
  management: '/my-stories',
  written: '/create-written-story',
  podcast: '/upload-podcast',
  reel: '/upload-reel',
  media: '/upload-media',
} as const;

export const ADMIN_CREATE_OPTIONS: AdminCreateOption[] = [
  {
    id: 'written',
    title: 'Written Story',
    description:
      'Share inspiring journeys, achievements, and impact stories through articles.',
    actionLabel: 'Upload Written Story',
    href: buildWrittenStoryCreateHref(),
  },
  {
    id: 'podcast',
    title: 'Podcast',
    description:
      'Upload conversations and episodes featuring youth experiences and success journeys.',
    actionLabel: 'Upload Podcast',
    href: ADMIN_CREATE_ROUTES.podcast,
  },
  // Temporarily hidden — re-enable Reel / Media options when ready.
  // {
  //   id: 'reel',
  //   title: 'Reel',
  //   description:
  //     'Upload short videos highlighting youth moments, activities, and achievements.',
  //   actionLabel: 'Upload Reel',
  //   href: ADMIN_CREATE_ROUTES.reel,
  // },
  // {
  //   id: 'media',
  //   title: 'Media',
  //   description:
  //     'Upload media & videos highlighting youth moments, activities, and achievements.',
  //   actionLabel: 'Upload Media',
  //   href: ADMIN_CREATE_ROUTES.media,
  // },
];

export const ADMIN_STORY_TYPES = ['Article', 'Blog'] as const;

export const ADMIN_FORM_CATEGORIES = [
  'Volunteering',
  'Community Outreach',
  'Youth Leadership',
  'Skill Development',
  'Sustainability & Environment',
  'Innovation',
] as const;

export const ADMIN_FORM_TAGS = [
  'Community Service',
  'Leadership',
  'Environment',
  'Education',
  'Health',
  'Digital Skills',
] as const;

export const ADMIN_FORM_LANGUAGES = [
  'English',
  'Hindi',
  'Tamil',
  'Telugu',
  'Bengali',
  'Marathi',
] as const;
