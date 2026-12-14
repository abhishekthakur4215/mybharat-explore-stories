import { getCdnAssetUrl } from '@/utils/cdn';

export type JourneyTabKey =
  | 'written'
  | 'articles'
  | 'videos'
  | 'gallery'
  | 'podcasts'
  | 'reels';

export type JourneyGalleryPhoto = {
  id: string;
  imageSrc: string;
  imageAlt: string;
  caption: string;
};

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
  /** Optional video URL (YouTube or direct video) for Video detail playback. */
  videoSrc?: string;
  /** Optional detail paragraphs shown in the "About The Video" card. */
  aboutParagraphs?: string[];
  /** Optional per-album photo set (populated by future Media API). */
  photos?: JourneyGalleryPhoto[];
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

export const JOURNEY_VIDEO_PLAY_ICON_SRC =
  'https://cdn-beta.mybharats.in/mybharat/assets/img/yuva_landing/play-circle.png';

/** Flip to `true` when a Journeys tab should appear again. */
export const SHOW_JOURNEY_VIDEOS_TAB = true;
export const SHOW_JOURNEY_GALLERY_TAB = true;
export const SHOW_JOURNEY_REELS_TAB = true;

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

/** Deep-link target: Journeys section with Photo Gallery tab selected. */
export const JOURNEYS_GALLERY_HREF = '/?tab=gallery#journeys-section';

/** Deep-link target: Journeys section with Videos tab selected. */
export const JOURNEYS_VIDEOS_HREF = '/?tab=videos#journeys-section';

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
      tags: ['Volunteering', 'Community Awareness', 'Youth Leadership'],
      title: 'Youth Stand Together Against Substance Abuse',
      description:
        'Volunteers and community leaders across Delhi unite in a grassroots rally promoting healthy living and drug-free neighbourhoods.',
      author: 'MY Bharat',
      location: 'Delhi',
      date: '5 Feb, 2026',
      likes: '3.2K',
      duration: '36m',
      views: ' ',
      imageSrc: getCdnAssetUrl('journeys/video-1.jpg'),
      imageAlt: 'Anti-drug rally video',
      videoSrc: 'https://youtu.be/QZSlDNgi-eQ',
      aboutParagraphs: [
        'In this video, volunteers and local officials in Delhi come together to spread awareness on preventing substance abuse among young people. Participants share firsthand reflections on mobilizing peers and families.',
        'The highlight captures how coordinated youth rallies and open community conversations foster accountability, solidarity, and long-term behavioural change across neighbourhoods.',
      ],
    },
    {
      id: 'video-2',
      tag: 'Video',
      tags: ['Campus Drives', 'Creative Advocacy', 'Youth Empowerment'],
      title: 'Creative Voices for a Drug-Free Campus',
      description:
        'Student volunteers in Mumbai use hand-painted posters and street outreach to spark honest conversations on campus wellbeing.',
      author: 'MY Bharat',
      location: 'Mumbai',
      date: '12 Feb, 2026',
      likes: '4.5K',
      duration: '42m',
      views: ' ',
      imageSrc: getCdnAssetUrl('journeys/video-2.jpg'),
      imageAlt: 'Rally posters video',
      videoSrc: 'https://youtu.be/oLwvq6dZuvE',
      aboutParagraphs: [
        'Mumbai college volunteers turn creative expression into civic advocacy by designing illustrated placards and hosting peer-led campus booths.',
        'Students discuss how visual storytelling breaks stigma and encourages fellow youth to choose mentorship, sports, and community volunteering.',
      ],
    },
    {
      id: 'video-3',
      tag: 'Video',
      tags: ['Peer Mentorship', 'Community Outreach', 'Social Impact'],
      title: 'Empowering Neighbourhoods Through Youth Dialogue',
      description:
        'A closer look at volunteer-led dialogue sessions in Varanasi empowering students to build resilient, supportive communities.',
      author: 'Ankit Verma',
      location: 'Varanasi',
      date: '20 Feb, 2026',
      likes: '2.8K',
      duration: '30m',
      views: ' ',
      imageSrc: getCdnAssetUrl('journeys/video-3.jpg'),
      imageAlt: 'Volunteers session video',
      videoSrc: 'https://youtu.be/aSOeiaAaCGE',
      aboutParagraphs: [
        'Led by youth coordinator Ankit Verma, this Varanasi session brings neighbourhood students together for candid discussions on resilience and healthy peer networks.',
        'Participants share practical ways local youth clubs support first-time volunteers and organize weekly community awareness activities.',
      ],
    },
    {
      id: 'video-4',
      tag: 'Video',
      tags: ['Civic Action', 'Nasha Mukt Bharat', 'Youth Leadership'],
      title: 'Walking Together for a Healthier Tomorrow',
      description:
        'Young changemakers in Jaipur lead a citywide awareness march inspiring peers to champion positive civic participation.',
      author: 'Priya Mehta',
      location: 'Jaipur',
      date: '1 Mar, 2026',
      likes: '5.1K',
      duration: '28m',
      views: ' ',
      imageSrc: getCdnAssetUrl('journeys/video-4.jpg'),
      imageAlt: 'Changemaker speech video',
      videoSrc: 'https://youtu.be/qcHD6ilGEZ0',
      aboutParagraphs: [
        'In Jaipur, Priya Mehta and hundreds of youth volunteers march through local neighbourhoods with banners calling for collective commitment to youth wellness.',
        'Through interviews along the route, speakers highlight how MY Bharat initiatives help young citizens turn awareness into sustained local leadership.',
      ],
    },
  ],
  /**
   * Photo Gallery album model: each entry represents a distinct gallery story
   * with its own unique `id`, `title`, and `imageAlt` (never shared across cards).
   * Until the production Media API provides per-album `photos`, seed entries
   * reuse the four static CDN thumbnails across stories.
   */
  gallery: [
    {
      id: 'gallery-1',
      tags: ['Volunteering', 'Community Outreach', 'Fundraising Events'],
      title: 'Youth Campaign Rally',
      description:
        'How young volunteers came together to support local initiatives and create meaningful impact in their communities',
      author: 'MY Bharat',
      location: 'Delhi',
      date: '10 May, 2026',
      views: '12.4K Views',
      likes: '4.5K',
      imageSrc: getCdnAssetUrl('journeys/gallery-1.jpg'),
      imageAlt: 'Volunteers marching in Youth Campaign Rally in Delhi',
    },
    {
      id: 'gallery-2',
      tags: ['Volunteering', 'Community Outreach', 'Awareness Drives'],
      title: 'Drug-Free India Campaign',
      description:
        'Exploring the journey of grassroots movements and their role in fostering community empowerment',
      author: 'MY Bharat',
      location: 'Pan India',
      date: '17 May, 2026',
      views: '9.8K Views',
      likes: '3.2K',
      imageSrc: getCdnAssetUrl('journeys/gallery-2.jpg'),
      imageAlt: 'Youth holding placards during Drug-Free India Campaign',
    },
    {
      id: 'gallery-3',
      tags: ['Volunteering', 'Community Outreach', 'Youth Leadership'],
      title: 'Community Awareness Drives',
      description:
        'A deep dive into the stories of change-makers transforming neighborhoods through collective action',
      author: 'MY Bharat',
      location: 'Bihar',
      date: '24 May, 2026',
      views: '8.6K Views',
      likes: '2.8K',
      imageSrc: getCdnAssetUrl('journeys/gallery-3.jpg'),
      imageAlt: 'Volunteers leading Community Awareness Drives in Bihar',
    },
    {
      id: 'gallery-4',
      tags: ['Volunteering', 'Sustainability', 'Campus Drives'],
      title: 'Student Anti-Drug Campaign',
      description:
        'Innovative strategies employed by youth groups to tackle social challenges and promote sustainability',
      author: 'MY Bharat',
      location: 'Bengaluru',
      date: '31 May, 2026',
      views: '14.2K Views',
      likes: '6.1K',
      imageSrc: getCdnAssetUrl('journeys/gallery-4.jpg'),
      imageAlt: 'College students participating in Anti-Drug Campaign in Bengaluru',
    },
    {
      id: 'gallery-5',
      tags: ['Volunteering', 'Community Outreach', 'Fundraising Events'],
      title: 'Youth Solidarity Walk',
      description:
        'The power of collaboration: How diverse teams unite to drive positive social change',
      author: 'MY Bharat',
      location: 'Lucknow',
      date: '4 June, 2026',
      views: '11.1K Views',
      likes: '4.5K',
      imageSrc: getCdnAssetUrl('journeys/gallery-1.jpg'),
      imageAlt: 'Participants gathered for Youth Solidarity Walk in Lucknow',
    },
    {
      id: 'gallery-6',
      tags: ['Volunteering', 'Community Outreach', 'Awareness Drives'],
      title: 'Campus Wellness Pledge',
      description:
        'Youth volunteers rallying together across campuses for a healthier, drug-free tomorrow',
      author: 'MY Bharat',
      location: 'Jaipur',
      date: '9 June, 2026',
      views: '9.4K Views',
      likes: '3.2K',
      imageSrc: getCdnAssetUrl('journeys/gallery-2.jpg'),
      imageAlt: 'Students taking Campus Wellness Pledge in Jaipur',
    },
    {
      id: 'gallery-7',
      tags: ['Volunteering', 'Community Outreach', 'Youth Leadership'],
      title: 'Neighborhood Outreach Workshop',
      description:
        'Mobilizing local communities through workshops, outreach walks, and youth-led pledges',
      author: 'MY Bharat',
      location: 'Patna',
      date: '14 June, 2026',
      views: '7.9K Views',
      likes: '2.8K',
      imageSrc: getCdnAssetUrl('journeys/gallery-3.jpg'),
      imageAlt: 'Youth facilitators hosting Neighborhood Outreach Workshop in Patna',
    },
    {
      id: 'gallery-8',
      tags: ['Volunteering', 'Sustainability', 'Campus Drives'],
      title: 'Clean & Resilient Youth Drive',
      description:
        'Students sharing impactful messages and leading awareness sessions in their neighborhoods',
      author: 'MY Bharat',
      location: 'Pune',
      date: '19 June, 2026',
      views: '13.5K Views',
      likes: '6.1K',
      imageSrc: getCdnAssetUrl('journeys/gallery-4.jpg'),
      imageAlt: 'Student volunteers leading Clean & Resilient Youth Drive in Pune',
    },
    {
      id: 'gallery-9',
      tags: ['Volunteering', 'Community Outreach', 'Fundraising Events'],
      title: 'National Youth Unity March',
      description:
        'Collective action in motion as youth changemakers inspire positive community transformation',
      author: 'MY Bharat',
      location: 'Chandigarh',
      date: '24 June, 2026',
      views: '10.3K Views',
      likes: '4.5K',
      imageSrc: getCdnAssetUrl('journeys/gallery-1.jpg'),
      imageAlt: 'Youth changemakers at National Youth Unity March in Chandigarh',
    },
    {
      id: 'gallery-10',
      tags: ['Volunteering', 'Community Outreach', 'Awareness Drives'],
      title: 'Healthy Tomorrow Awareness Meet',
      description:
        'Empowering young voices to champion wellness, resilience, and civic responsibility',
      author: 'MY Bharat',
      location: 'Bhopal',
      date: '29 June, 2026',
      views: '8.8K Views',
      likes: '3.2K',
      imageSrc: getCdnAssetUrl('journeys/gallery-2.jpg'),
      imageAlt: 'Volunteers speaking at Healthy Tomorrow Awareness Meet in Bhopal',
    },
    {
      id: 'gallery-11',
      tags: ['Volunteering', 'Community Outreach', 'Youth Leadership'],
      title: 'Civic Connect Volunteer Circle',
      description:
        'Grassroots volunteers connecting with citizens to strengthen community support networks',
      author: 'MY Bharat',
      location: 'Kochi',
      date: '4 July, 2026',
      views: '7.4K Views',
      likes: '2.8K',
      imageSrc: getCdnAssetUrl('journeys/gallery-3.jpg'),
      imageAlt: 'Civic Connect Volunteer Circle interacting with citizens in Kochi',
    },
    {
      id: 'gallery-12',
      tags: ['Volunteering', 'Sustainability', 'Campus Drives'],
      title: 'Youth Changemakers Summit',
      description:
        'Building bridges across regions through shared purpose, service, and youth solidarity',
      author: 'MY Bharat',
      location: 'Hyderabad',
      date: '9 July, 2026',
      views: '12.9K Views',
      likes: '6.1K',
      imageSrc: getCdnAssetUrl('journeys/gallery-4.jpg'),
      imageAlt: 'Youth leaders gathered at Youth Changemakers Summit in Hyderabad',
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
