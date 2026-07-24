export type AdminStoryStatus = 'Published' | 'Draft' | 'Submitted';

export type AdminStoryType =
  | 'Written Story'
  | 'Podcast'
  | 'Reel'
  | 'Media';

export type AdminStoryRow = {
  id: string;
  title: string;
  type: AdminStoryType;
  category: string;
  createdBy: string;
  dateCreated: string;
  status: AdminStoryStatus;
  views: string;
  likes: string;
};

/** Filter option labels — static until admin APIs are wired. */
export const ADMIN_CONTENT_TYPES = [
  'All',
  'Written Story',
  'Podcast',
  'Reel',
  'Media',
] as const;

export const ADMIN_CATEGORIES = [
  'All',
  'Volunteering',
  'Community',
  'Health Tech',
  'Agriculture',
  'Social Impact',
  'Environment',
] as const;

export const ADMIN_STATUSES = [
  'All',
  'Published',
  'Draft',
] as const;

export const ADMIN_DATE_RANGES = [
  'All',
  'Last 7 days',
  'Last 30 days',
  'Last 90 days',
  'This year',
] as const;

/**
 * Legacy Figma sample rows. Prefer `ADMIN_NON_WRITTEN_STORY_ROWS` for mocks;
 * written stories load from POST /api/v1/articles.
 */
export const ADMIN_STORY_ROWS: AdminStoryRow[] = [
  {
    id: '1',
    title: 'Learning Today, Leading Tomorrow',
    type: 'Written Story',
    category: 'Volunteering',
    createdBy: 'Sneha Verma',
    dateCreated: '15 Jul',
    status: 'Published',
    views: '1.2L',
    likes: '12K',
  },
  {
    id: '2',
    title: 'Bridging Cultures Through Art',
    type: 'Podcast',
    category: 'Community',
    createdBy: 'Luis Martinez',
    dateCreated: '22 Jul',
    status: 'Published',
    views: '2.4L',
    likes: '8.5K',
  },
  {
    id: '3',
    title: 'Tech Innovations Transforming Healthcare',
    type: 'Reel',
    category: 'Health Tech',
    createdBy: 'Ananya Singh',
    dateCreated: '10 Aug',
    status: 'Draft',
    views: '2.4L',
    likes: '20K',
  },
  {
    id: '4',
    title: 'Sustainable Practices in Urban Farming',
    type: 'Media',
    category: 'Agriculture',
    createdBy: 'Marcus Lee',
    dateCreated: '28 Jul',
    status: 'Published',
    views: '90K',
    likes: '5.3K',
  },
  {
    id: '5',
    title: 'Empowering Women Through Education',
    type: 'Written Story',
    category: 'Social Impact',
    createdBy: 'Aisha Khan',
    dateCreated: '5 Aug',
    status: 'Published',
    views: '1.4L',
    likes: '14K',
  },
  {
    id: '6',
    title: 'The Future of Renewable Energy',
    type: 'Podcast',
    category: 'Environment',
    createdBy: 'Oliver Grant',
    dateCreated: '12 Aug',
    status: 'Draft',
    views: '1.1L',
    likes: '11K',
  },
];

/** Non-written mock rows until podcast/reel/media list APIs exist. */
export const ADMIN_NON_WRITTEN_STORY_ROWS: AdminStoryRow[] =
  ADMIN_STORY_ROWS.filter((row) => row.type !== 'Written Story');
