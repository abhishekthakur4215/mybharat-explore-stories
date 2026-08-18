import { getCdnAssetUrl } from '@/utils/cdn';

export type FeaturedStory = {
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

export const FEATURED_STORIES_CONTENT = {
  titlePrefix: 'Featured',
  titleHighlight: 'Youth Stories',
  subtitle:
    'Explore selected stories highlighting the experiences, achievements, and contributions of youth across India.',
  viewAllLabel: 'View All',
} as const;

export const FEATURED_STORIES: FeaturedStory[] = [
  {
    id: 'creating-impact',
    tag: 'Experiential Learning',
    title: 'Creating Impact Through Community Service',
    description:
      'A story of youth participation in volunteer initiatives and efforts towards improving local communities.',
    author: 'Rahul Verma',
    location: 'Maharashtra',
    date: '15 July, 2026',
    likes: '3.2K Likes',
    imageSrc: getCdnAssetUrl('featured/story-1.jpg'),
    imageAlt: 'Youth volunteers working together in a community initiative',
  },
  {
    id: 'building-skills',
    tag: 'Experiential Learning',
    title: 'Building Skills Through Real Experiences',
    description:
      'A journey showcasing how MY Bharat opportunities helped youth gain exposure and develop new skills.',
    author: 'Ananya Singh',
    location: 'Delhi',
    date: '22 August, 2026',
    likes: '4.5K Likes',
    imageSrc: getCdnAssetUrl('featured/story-2.jpg'),
    imageAlt: 'Young students collaborating during an experiential learning program',
  },
  {
    id: 'youth-participation',
    tag: 'Events',
    title: 'Youth Participation Across India',
    description:
      'Highlights of young individuals taking part in events, campaigns, and national initiatives.',
    author: 'Karan Malhotra',
    location: 'Tamil Nadu',
    date: '30 September, 2026',
    likes: '2.9K Likes',
    imageSrc: getCdnAssetUrl('featured/story-3.jpg'),
    imageAlt: 'Youth participants at a national community event',
  },
];
