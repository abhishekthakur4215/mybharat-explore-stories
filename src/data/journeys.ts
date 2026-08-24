import { getCdnAssetUrl } from '@/utils/cdn';

export type JourneyTabKey =
  | 'written'
  | 'articles'
  | 'videos'
  | 'gallery'
  | 'podcasts'
  | 'reels';

export type JourneyItem = {
  id: string;
  tag?: string;
  tags?: string[];
  title: string;
  description?: string;
  author: string;
  location: string;
  date: string;
  likes: string;
  duration?: string;
  views?: string;
  imageSrc: string;
  imageAlt: string;
  /** Prefetched detail href — prefer over building paths in JSX. */
  href?: string;
};

export const JOURNEYS_CONTENT = {
  titlePrefix: 'Journeys That Inspire a',
  titleHighlight: 'Billion Dreams',
  subtitle:
    'Browse blogs, articles, and podcasts from youth across India who have created meaningful impact and shared their journeys.',
  filtersLabel: 'Filters',
  totalItems: 15000,
} as const;

/** Flip to `true` when a Journeys tab should appear again. */
export const SHOW_JOURNEY_VIDEOS_TAB = false;
export const SHOW_JOURNEY_GALLERY_TAB = false;
export const SHOW_JOURNEY_REELS_TAB = false;

const ALL_JOURNEY_TABS: { key: JourneyTabKey; label: string }[] = [
  { key: 'articles', label: 'Article' },
  { key: 'written', label: 'Blog' },
  { key: 'videos', label: 'Videos' },
  { key: 'gallery', label: 'Photo Gallery' },
  { key: 'podcasts', label: 'Podcasts' },
  { key: 'reels', label: 'Reels' },
];

const JOURNEY_TAB_ENABLED: Record<JourneyTabKey, boolean> = {
  written: true,
  articles: true,
  podcasts: true,
  videos: SHOW_JOURNEY_VIDEOS_TAB,
  gallery: SHOW_JOURNEY_GALLERY_TAB,
  reels: SHOW_JOURNEY_REELS_TAB,
};

/** Tabs currently shown in Journeys That Inspire a Billion Dreams. */
export const JOURNEY_TABS = ALL_JOURNEY_TABS.filter(
  (tab) => JOURNEY_TAB_ENABLED[tab.key],
);

export function isJourneyTabKey(value: string | null | undefined): value is JourneyTabKey {
  return JOURNEY_TABS.some((tab) => tab.key === value);
}

/** Deep-link target: Journeys section with Podcasts tab selected. */
export const JOURNEYS_PODCASTS_HREF = '/?tab=podcasts#journeys-section';

/** Deep-link target: Journeys section with Reels tab selected. */
export const JOURNEYS_REELS_HREF = '/?tab=reels#journeys-section';

/** Deep-link target: Journeys section with Article tab selected. */
export const JOURNEYS_ARTICLES_HREF = '/?tab=articles#journeys-section';

export const JOURNEY_STORIES: Record<JourneyTabKey, JourneyItem[]> = {
  written: [
    {
      id: 'written-1',
      tag: 'Experiential Learning',
      title: 'Creating Change Through Collective Action',
      description:
        'How young volunteers came together to support local initiatives and create meaningful impact in their communities',
      author: 'Rahul Verma',
      location: 'Maharashtra',
      date: '15 July, 2026',
      likes: '3.2K Likes',
      imageSrc: getCdnAssetUrl('journeys/written-1.jpg'),
      imageAlt: 'Community action story',
    },
    {
      id: 'written-2',
      tag: 'Sustainability & Environment',
      title: 'Greening Our Future One Step at a Time',
      description:
        'A group of students launching a city-wide campaign to reduce plastic waste and promote recycling habits',
      author: 'Ananya Singh',
      location: 'Delhi',
      date: '21 August, 2026',
      likes: '5.1K Likes',
      imageSrc: getCdnAssetUrl('journeys/written-2.jpg'),
      imageAlt: 'Green initiative',
    },
    {
      id: 'written-3',
      tag: 'Skill Development',
      title: 'How I Learned to Lead Through Volunteering',
      description:
        'A journey of personal growth, leadership, and skill-building through MY Bharat volunteer programs',
      author: 'Arjun Patel',
      location: 'Gujarat',
      date: '2 Jan, 2026',
      likes: '1.2K Likes',
      imageSrc: getCdnAssetUrl('journeys/written-3.jpg'),
      imageAlt: 'Leadership story',
    },
    {
      id: 'written-4',
      tag: 'Community',
      title: 'Bridging the Digital Divide in Rural India',
      description:
        'Youth-led digital literacy initiatives helping rural communities access education and opportunities',
      author: 'Meera Nair',
      location: 'Kerala',
      date: '15 Jan, 2026',
      likes: '980 Likes',
      imageSrc: getCdnAssetUrl('journeys/written-4.jpg'),
      imageAlt: 'Digital community',
    },
  ],
  videos: [
    {
      id: 'video-1',
      tag: 'Video',
      title: 'Designing the Future with Passion',
      author: 'MY Bharat',
      location: 'Delhi',
      date: '5 Feb, 2026',
      likes: '3.2K',
      duration: '36m',
      imageSrc: getCdnAssetUrl('journeys/video-1.jpg'),
      imageAlt: 'Anti-drug rally video',
    },
    {
      id: 'video-2',
      tag: 'Video',
      title: 'Designing the Future with Passion',
      author: 'MY Bharat',
      location: 'Mumbai',
      date: '12 Feb, 2026',
      likes: '4.5K',
      duration: '42m',
      imageSrc: getCdnAssetUrl('journeys/video-2.jpg'),
      imageAlt: 'Rally posters video',
    },
    {
      id: 'video-3',
      tag: 'Video',
      title: 'Designing the Future with Passion',
      author: 'Ankit Verma',
      location: 'Varanasi',
      date: '20 Feb, 2026',
      likes: '2.8K',
      duration: '30m',
      imageSrc: getCdnAssetUrl('journeys/video-3.jpg'),
      imageAlt: 'Volunteers session video',
    },
    {
      id: 'video-4',
      tag: 'Video',
      title: 'Designing the Future with Passion',
      author: 'Priya Mehta',
      location: 'Jaipur',
      date: '1 Mar, 2026',
      likes: '5.1K',
      duration: '28m',
      imageSrc: getCdnAssetUrl('journeys/video-4.jpg'),
      imageAlt: 'Changemaker speech video',
    },
  ],
  gallery: [
    {
      id: 'gallery-1',
      title: 'Youth Campaign Rally',
      author: 'MY Bharat',
      location: 'Delhi',
      date: '10 May, 2026',
      likes: '4.5K',
      imageSrc: getCdnAssetUrl('journeys/gallery-1.jpg'),
      imageAlt: 'Rally photo 1',
    },
    {
      id: 'gallery-2',
      title: 'Drug-Free India Campaign',
      author: 'MY Bharat',
      location: 'Pan India',
      date: '17 May, 2026',
      likes: '3.2K',
      imageSrc: getCdnAssetUrl('journeys/gallery-2.jpg'),
      imageAlt: 'Rally photo 2',
    },
    {
      id: 'gallery-3',
      title: 'Community Awareness Drives',
      author: 'MY Bharat',
      location: 'Bihar',
      date: '24 May, 2026',
      likes: '2.8K',
      imageSrc: getCdnAssetUrl('journeys/gallery-3.jpg'),
      imageAlt: 'Rally photo 3',
    },
    {
      id: 'gallery-4',
      title: 'Student Anti-Drug Campaign',
      author: 'MY Bharat',
      location: 'Bengaluru',
      date: '31 May, 2026',
      likes: '6.1K',
      imageSrc: getCdnAssetUrl('journeys/gallery-4.jpg'),
      imageAlt: 'Rally photo 4',
    },
    {
      id: 'gallery-5',
      title: 'Youth Campaign Rally',
      author: 'MY Bharat',
      location: 'Delhi',
      date: '10 May, 2026',
      likes: '4.5K',
      imageSrc: getCdnAssetUrl('journeys/gallery-1.jpg'),
      imageAlt: 'Rally photo 5',
    },
    {
      id: 'gallery-6',
      title: 'Drug-Free India Campaign',
      author: 'MY Bharat',
      location: 'Pan India',
      date: '17 May, 2026',
      likes: '3.2K',
      imageSrc: getCdnAssetUrl('journeys/gallery-2.jpg'),
      imageAlt: 'Rally photo 6',
    },
    {
      id: 'gallery-7',
      title: 'Community Awareness Drives',
      author: 'MY Bharat',
      location: 'Bihar',
      date: '24 May, 2026',
      likes: '2.8K',
      imageSrc: getCdnAssetUrl('journeys/gallery-3.jpg'),
      imageAlt: 'Rally photo 7',
    },
    {
      id: 'gallery-8',
      title: 'Student Anti-Drug Campaign',
      author: 'MY Bharat',
      location: 'Bengaluru',
      date: '31 May, 2026',
      likes: '6.1K',
      imageSrc: getCdnAssetUrl('journeys/gallery-4.jpg'),
      imageAlt: 'Rally photo 8',
    },
    {
      id: 'gallery-9',
      title: 'Youth Campaign Rally',
      author: 'MY Bharat',
      location: 'Delhi',
      date: '10 May, 2026',
      likes: '4.5K',
      imageSrc: getCdnAssetUrl('journeys/gallery-1.jpg'),
      imageAlt: 'Rally photo 9',
    },
    {
      id: 'gallery-10',
      title: 'Drug-Free India Campaign',
      author: 'MY Bharat',
      location: 'Pan India',
      date: '17 May, 2026',
      likes: '3.2K',
      imageSrc: getCdnAssetUrl('journeys/gallery-2.jpg'),
      imageAlt: 'Rally photo 10',
    },
    {
      id: 'gallery-11',
      title: 'Community Awareness Drives',
      author: 'MY Bharat',
      location: 'Bihar',
      date: '24 May, 2026',
      likes: '2.8K',
      imageSrc: getCdnAssetUrl('journeys/gallery-3.jpg'),
      imageAlt: 'Rally photo 11',
    },
    {
      id: 'gallery-12',
      title: 'Student Anti-Drug Campaign',
      author: 'MY Bharat',
      location: 'Bengaluru',
      date: '31 May, 2026',
      likes: '6.1K',
      imageSrc: getCdnAssetUrl('journeys/gallery-4.jpg'),
      imageAlt: 'Rally photo 12',
    },
  ],
  podcasts: [
    {
      id: 'podcast-1',
      tags: [
        'Environmental Initiatives',
        'Tree Plantation Drives',
        'Green Earth Campaigns',
      ],
      title: 'Planting Seeds of Change: Empowering Communities for a Greener Tomorrow',
      description:
        'Exploring the collective efforts of volunteers working to restore urban green spaces and raise awareness about environmental conservation.',
      author: 'MY Bharat Podcast',
      location: 'India',
      date: '30 July, 2026',
      likes: '4.5K Likes',
      views: '14.1K Views',
      duration: '40m Watch',
      imageSrc: getCdnAssetUrl('journeys/podcast-1.jpg'),
      imageAlt: 'Podcast cover studio',
    },
    {
      id: 'podcast-2',
      tags: ['Skilling for Future', 'Vocational Opportunities'],
      title: 'Mastering New Age Skills: Preparing Youth for Global Careers',
      description:
        'Insights into how digital learning modules and vocational programs are enabling youth in tier-2 and tier-3 cities to secure futures.',
      author: 'MY Bharat Podcast',
      location: 'India',
      date: '15 August, 2026',
      likes: '3.2K Likes',
      views: '10.5K Views',
      duration: '35m Watch',
      imageSrc: getCdnAssetUrl('journeys/podcast-2.jpg'),
      imageAlt: 'Skilling podcast',
    },
    {
      id: 'podcast-3',
      tags: ['Women Empowerment', 'Leadership Stories'],
      title: 'Leading from the Front: Inspiring Journeys of Rural Women Leaders',
      description:
        'Hear from women leaders who have transformed their village panchayats and initiated major digital governance programs.',
      author: 'MY Bharat Podcast',
      location: 'India',
      date: '25 August, 2026',
      likes: '6.1K Likes',
      views: '18.3K Views',
      duration: '45m Watch',
      imageSrc: getCdnAssetUrl('journeys/podcast-3.jpg'),
      imageAlt: 'Women leaders podcast',
    },
    {
      id: 'podcast-4',
      tags: ['Community Welfare', 'Health & Nutrition'],
      title: 'Driving Health Initiatives: Student Campaigns on Nutrition awareness',
      description:
        'A conversation with youth ambassadors who conducted massive nutrition drives across rural communities to combat malnutrition.',
      author: 'MY Bharat Podcast',
      location: 'India',
      date: '5 September, 2026',
      likes: '2.4K Likes',
      views: '8.9K Views',
      duration: '30m Watch',
      imageSrc: getCdnAssetUrl('journeys/podcast-4.jpg'),
      imageAlt: 'Nutrition drive podcast',
    },
  ],
  articles: [],
  reels: [],
};
