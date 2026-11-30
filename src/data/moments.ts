import { getCdnAssetUrl } from '@/utils/cdn';

export type CommunityMoment = {
  id: string;
  tag: string;
  tags?: string[];
  title: string;
  description?: string;
  author: string;
  location: string;
  date?: string;
  likes: string;
  views?: string;
  duration: string;
  imageSrc: string;
  imageAlt: string;
  /** YouTube link or uploaded video URL, for inline play on the landing carousel. */
  videoSrc?: string;
};

export const MOMENTS_CONTENT = {
  titlePrefix: 'Moments from',
  titleHighlight: 'MY Bharat',
  titleSuffix: 'Community',
  subtitle:
    'Watch short videos featuring youth experiences, events, achievements, and initiatives from across India.',
  viewAllLabel: 'View All',
} as const;

export const COMMUNITY_MOMENTS: CommunityMoment[] = [
  {
    id: 'learning-leading',
    tag: 'Volunteering',
    tags: ['Volunteering', 'Community Outreach', 'Fundraising Events'],
    title: 'Learning Today, Leading Tomorrow',
    description:
      'A short reel capturing how youth volunteers turn everyday service into lasting community leadership through MY Bharat.',
    author: 'Sneha Verma',
    location: 'New Delhi',
    date: '15 July, 2026',
    likes: '3.2K',
    views: '12.4K',
    duration: '36s',
    imageSrc: getCdnAssetUrl('moments/moment-1.jpg'),
    imageAlt: 'Youth volunteering in a community program',
  },
  {
    id: 'designing-future',
    tag: 'Events',
    tags: ['Events', 'Youth Leadership', 'Community Outreach'],
    title: 'Designing the Future with Passion',
    description:
      'Young innovators share how creative collaboration at MY Bharat events helps them design solutions for tomorrow.',
    author: 'Arjun Patel',
    location: 'Bangalore',
    date: '12 July, 2026',
    likes: '3.2K',
    views: '10.8K',
    duration: '54s',
    imageSrc: getCdnAssetUrl('moments/moment-2.jpg'),
    imageAlt: 'Youth participating in a community event',
  },
  {
    id: 'embracing-change',
    tag: 'Experiential Learning',
    tags: ['Experiential Learning', 'Community Outreach', 'Youth Leadership'],
    title: 'Embracing Change for Growth',
    description:
      'Follow Maya Singh as she embraces new experiences, builds confidence, and grows through hands-on learning with MY Bharat.',
    author: 'Maya Singh',
    location: 'Mumbai',
    date: '10 July, 2026',
    likes: '3.2K',
    views: '11.2K',
    duration: '36s',
    imageSrc: getCdnAssetUrl('moments/moment-3.jpg'),
    imageAlt: 'Youth engaged in experiential learning',
  },
  {
    id: 'building-bridges',
    tag: 'Events',
    tags: ['Events', 'Community Outreach', 'Volunteering'],
    title: 'Building Bridges for Success',
    description:
      'A vibrant moment from HYDERABAD showing how youth events build bridges between communities and opportunity.',
    author: 'Rohan Mehta',
    location: 'Hyderabad',
    date: '08 July, 2026',
    likes: '3.2K',
    views: '9.6K',
    duration: '41s',
    imageSrc: getCdnAssetUrl('moments/moment-4.jpg'),
    imageAlt: 'Youth parade celebrating community success',
  },
  {
    id: 'rising-through-work',
    tag: 'Skill Development',
    tags: ['Skill Development', 'Vocational Opportunities'],
    title: 'Rising Through Hard Work and Dedication',
    description:
      'Priya Sharma shares how consistent practice and MY Bharat skill programs helped her rise with dedication.',
    author: 'Priya Sharma',
    location: 'Chennai',
    date: '05 July, 2026',
    likes: '4.1K',
    views: '13.1K',
    duration: '42s',
    imageSrc: getCdnAssetUrl('moments/moment-5.jpg'),
    imageAlt: 'Youth developing skills in a workshop',
  },
  {
    id: 'better-tomorrow',
    tag: 'Volunteering',
    tags: ['Volunteering', 'Community Outreach'],
    title: 'Together We Build a Better Tomorrow',
    description:
      'A community volunteering reel that shows how collective action creates hope for a better tomorrow.',
    author: 'Vikram Nair',
    location: 'Kerala',
    date: '02 July, 2026',
    likes: '2.8K',
    views: '8.4K',
    duration: '28s',
    imageSrc: getCdnAssetUrl('moments/moment-6.jpg'),
    imageAlt: 'Community volunteering initiative',
  },
  {
    id: 'voices-of-youth',
    tag: 'Community',
    tags: ['Community', 'Youth Leadership'],
    title: 'Voices of the Youth Shaping India',
    description:
      'Young voices from Pune share how local conversations and MY Bharat platforms shape a stronger India.',
    author: 'Anjali Rao',
    location: 'Pune',
    date: '28 June, 2026',
    likes: '5.6K',
    views: '15.2K',
    duration: '51s',
    imageSrc: getCdnAssetUrl('moments/moment-7.jpg'),
    imageAlt: 'Youth community gathering',
  },
  {
    id: 'ideas-change-world',
    tag: 'Innovation',
    tags: ['Innovation', 'Social Entrepreneurship'],
    title: 'Ideas That Will Change the World',
    description:
      'Kiran Joshi highlights youth-led ideas that turn local challenges into scalable impact.',
    author: 'Kiran Joshi',
    location: 'Ahmedabad',
    date: '24 June, 2026',
    likes: '6.3K',
    views: '16.7K',
    duration: '44s',
    imageSrc: getCdnAssetUrl('moments/moment-8.jpg'),
    imageAlt: 'Youth innovation and collaboration',
  },
  {
    id: 'celebrating-roots',
    tag: 'Culture',
    tags: ['Culture', 'Community'],
    title: 'Celebrating Our Roots with Pride',
    description:
      'A cultural celebration reel that honours heritage while youth lead with pride and purpose.',
    author: 'Disha Menon',
    location: 'Jaipur',
    date: '20 June, 2026',
    likes: '7.2K',
    views: '18.3K',
    duration: '38s',
    imageSrc: getCdnAssetUrl('moments/moment-9.jpg'),
    imageAlt: 'Cultural celebration with youth',
  },
  {
    id: 'champions-making',
    tag: 'Sports',
    tags: ['Sports', 'Youth Leadership'],
    title: 'Champions in the Making Every Day',
    description:
      'Rahul Kumar captures everyday sporting discipline that shapes champions across India.',
    author: 'Rahul Kumar',
    location: 'Lucknow',
    date: '16 June, 2026',
    likes: '4.9K',
    views: '12.0K',
    duration: '33s',
    imageSrc: getCdnAssetUrl('moments/moment-10.jpg'),
    imageAlt: 'Youth sports activity',
  },
];
