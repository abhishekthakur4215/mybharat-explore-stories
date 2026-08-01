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
