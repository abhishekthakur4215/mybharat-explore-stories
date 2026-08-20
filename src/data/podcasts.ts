import { getCdnAssetUrl } from '@/utils/cdn';

export type PodcastEpisode = {
  id: string;
  episode: string;
  tags: string[];
  title: string;
  description: string;
  summaryTitle: string;
  duration: string;
  likes: string;
  views: string;
  date: string;
  imageSrc: string;
  imageAlt: string;
  /** Prefetched detail href — prefer over building paths in JSX. */
  href?: string;
};

export const PODCASTS_CONTENT = {
  titlePrefix: 'Podcasts of Young',
  titleHighlight: 'India',
  subtitle:
    'Listen to inspiring conversations featuring youth experiences, achievements, and stories from the MY Bharat community.',
  viewAllLabel: 'View All',
} as const;

export const PODCAST_EPISODES: PodcastEpisode[] = [
  {
    id: 'my-journey',
    episode: 'Ep 1',
    tags: ['Volunteering', 'Community Outreach', 'Fundraising Events'],
    title: 'My Journey with MY Bharat',
    description:
      'A heartwarming narrative showcasing the dedication of volunteers who are committed to creating enriching learning experiences and skill-building workshops for underserved communities.',
    summaryTitle: 'Youth Voices on Building Community Impact',
    duration: '18m Watch',
    likes: '3.2K Likes',
    views: '12.4K Views',
    date: '15 July, 2026',
    imageSrc: getCdnAssetUrl('podcasts/podcast-1.jpg'),
    imageAlt: 'Podcast host recording an episode about MY Bharat',
    href: '/podcasts/my-journey',
  },
  {
    id: 'ideas-to-impact',
    episode: 'Ep 2',
    tags: ['Innovation', 'Social Entrepreneurship', 'Youth Leadership'],
    title: 'From Ideas to Impact',
    description:
      'Young changemakers share their journey of turning ideas into action and making a real difference in their neighbourhoods.',
    summaryTitle: 'Turning Ideas into Real Community Change',
    duration: '24m Watch',
    likes: '4.1K Likes',
    views: '10.8K Views',
    date: '22 July, 2026',
    imageSrc: getCdnAssetUrl('podcasts/podcast-2.jpg'),
    imageAlt: 'Youth innovators discussing community impact',
    href: '/podcasts/ideas-to-impact',
  },
  {
    id: 'skills-for-tomorrow',
    episode: 'Ep 3',
    tags: ['Skilling for Future', 'Vocational Opportunities', 'Digital Learning'],
    title: 'Skills for Tomorrow',
    description:
      'Exploring how MY Bharat opportunities are helping young people build skills for the future through hands-on assignments.',
    summaryTitle: 'Preparing Youth for Global Careers',
    duration: '21m Watch',
    likes: '2.8K Likes',
    views: '9.6K Views',
    date: '30 July, 2026',
    imageSrc: getCdnAssetUrl('podcasts/podcast-3.jpg'),
    imageAlt: 'Students collaborating during a skills workshop',
    href: '/podcasts/skills-for-tomorrow',
  },
];
