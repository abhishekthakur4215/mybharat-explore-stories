import { getCdnAssetUrl } from '@/utils/cdn';

export type ChangeStory = {
  id: string;
  tag: string;
  title: string;
  description: string;
  author: string;
  location: string;
  date: string;
  likes: string;
  imageSrc: string;
  imageAlt: string;
};

export type ChangeStorySideVariant = 'lavender' | 'blue';

export type ChangeStorySide = ChangeStory & {
  variant: ChangeStorySideVariant;
};

export const STORIES_CREATING_CHANGE_CONTENT = {
  titlePrefix: 'Stories Creating',
  titleHighlight: 'Change',
  subtitle:
    'Explore selected journeys showcasing youth contributions, community initiatives, and achievements from different regions.',
  viewAllLabel: 'View All',
} as const;

export const CHANGE_STORY_FEATURED: ChangeStory = {
  id: 'collective-action',
  tag: 'Volunteering',
  title: 'Creating Change Through Collective Action',
  description:
    'How young volunteers came together to support local initiatives and create meaningful impact in their communities.',
  author: 'Arjun Rao',
  location: 'Hyderabad',
  date: '19 November, 2026',
  likes: '5.4K Likes',
  imageSrc: getCdnAssetUrl('creating-change/story-main.jpg'),
  imageAlt: 'Youth cycling volunteers creating change',
};

export const CHANGE_STORY_SIDE: ChangeStorySide[] = [
  {
    id: 'skills-beyond-classrooms',
    tag: 'Volunteering',
    title: 'Building Skills Beyond Classrooms',
    description:
      'How practical exposure and real-world experiences helped youth develop skills and unlock new opportunities.',
    author: 'Neha Kapoor',
    location: 'Chennai',
    date: '19 November, 2026',
    likes: '5.4K Likes',
    imageSrc: getCdnAssetUrl('creating-change/story-2.jpg'),
    imageAlt: 'Youth building skills through community work',
    variant: 'lavender',
  },
  {
    id: 'learning-leading',
    tag: 'Volunteering',
    title: 'Learning Today, Leading Tomorrow',
    description:
      'How practical exposure and real-world experiences helped youth develop skills and unlock new opportunities.',
    author: 'Arjun Rao',
    location: 'Hyderabad',
    date: '19 November, 2026',
    likes: '5.4K Likes',
    imageSrc: getCdnAssetUrl('creating-change/story-3.jpg'),
    imageAlt: 'Youth learning and leading community initiatives',
    variant: 'blue',
  },
];
