export type JourneyFilterSection =
  | 'state'
  | 'district'
  | 'category'
  | 'tags'
  | 'dateRange';

export type JourneyFiltersState = {
  states: string[];
  districts: string[];
  categories: string[];
  tags: string[];
  dateFrom: string;
  dateTo: string;
};

export const EMPTY_JOURNEY_FILTERS: JourneyFiltersState = {
  states: [],
  districts: [],
  categories: [],
  tags: [],
  dateFrom: '',
  dateTo: '',
};

/**
 * When false, Tags is hidden in the Journeys landing filter popup.
 * Set to `true` to show Tags again.
 */
export const SHOW_JOURNEY_FILTER_TAGS = false;

export const JOURNEY_FILTER_SECTIONS: {
  key: JourneyFilterSection;
  label: string;
}[] = [
  { key: 'state', label: 'State' },
  { key: 'district', label: 'District' },
  { key: 'category', label: 'Category' },
  ...(SHOW_JOURNEY_FILTER_TAGS
    ? ([{ key: 'tags', label: 'Tags' }] as const)
    : []),
  { key: 'dateRange', label: 'Date Range' },
];

export const JOURNEY_FILTER_STATES = [
  'Maharashtra',
  'Delhi',
  'Karnataka',
  'Tamil Nadu',
  'Gujarat',
  'West Bengal',
  'Rajasthan',
  'Uttar Pradesh',
  'Kerala',
  'Punjab',
  'Haryana',
  'Madhya Pradesh',
  'Bihar',
  'Odisha',
  'Telangana',
  'Andhra Pradesh',
  'Assam',
  'Jharkhand',
  'Chhattisgarh',
  'Himachal Pradesh',
] as const;

export const JOURNEY_FILTER_DISTRICTS: Record<string, string[]> = {
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane'],
  Delhi: ['New Delhi', 'South Delhi', 'North Delhi', 'East Delhi'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Salem'],
  Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot'],
  'West Bengal': ['Kolkata', 'Howrah', 'Darjeeling', 'Siliguri'],
  Rajasthan: ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota'],
  'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Varanasi', 'Noida'],
  Kerala: ['Thiruvananthapuram', 'Kochi', 'Kozhikode'],
  Punjab: ['Amritsar', 'Ludhiana', 'Chandigarh'],
  Haryana: ['Gurugram', 'Faridabad', 'Hisar'],
  'Madhya Pradesh': ['Bhopal', 'Indore', 'Gwalior'],
  Bihar: ['Patna', 'Gaya', 'Muzaffarpur'],
  Odisha: ['Bhubaneswar', 'Cuttack', 'Puri'],
  Telangana: ['Hyderabad', 'Warangal', 'Nizamabad'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur'],
  Assam: ['Guwahati', 'Dibrugarh', 'Jorhat'],
  Jharkhand: ['Ranchi', 'Jamshedpur', 'Dhanbad'],
  Chhattisgarh: ['Raipur', 'Bilaspur', 'Durg'],
  'Himachal Pradesh': ['Shimla', 'Manali', 'Dharamshala'],
};

export const JOURNEY_FILTER_CATEGORIES = [
  'Experiential Learning',
  'Sustainability & Environment',
  'Skill Development',
  'Volunteering',
  'Community Outreach',
  'Youth Leadership',
  'Innovation',
  'Sports',
  'Culture',
  'Events',
] as const;

export const JOURNEY_FILTER_TAGS = [
  'Community Service',
  'Leadership',
  'Environment',
  'Education',
  'Health',
  'Digital Skills',
  'Women Empowerment',
  'Rural Development',
  'Sports',
  'Arts & Culture',
] as const;

export function countJourneyFilterSelections(
  filters: JourneyFiltersState,
): Record<JourneyFilterSection, number> {
  return {
    state: filters.states.length,
    district: filters.districts.length,
    category: filters.categories.length,
    tags: SHOW_JOURNEY_FILTER_TAGS ? filters.tags.length : 0,
    dateRange: filters.dateFrom || filters.dateTo ? 1 : 0,
  };
}

export function hasActiveJourneyFilters(filters: JourneyFiltersState): boolean {
  const counts = countJourneyFilterSelections(filters);
  return Object.values(counts).some((count) => count > 0);
}

/**
 * Filters-button badge count — number of active filter sections (each section
 * with any selection counts as 1), matching the moderation Filters badge.
 */
export function countActiveJourneyFilterSections(
  filters: JourneyFiltersState,
): number {
  const counts = countJourneyFilterSelections(filters);
  return Object.values(counts).reduce(
    (total, count) => total + (count > 0 ? 1 : 0),
    0,
  );
}

/** Parse display dates like "15 July, 2026" or ISO-ish strings to timestamp. */
export function parseJourneyDate(value?: string): number | null {
  if (!value?.trim()) return null;
  const parsed = Date.parse(value);
  if (!Number.isNaN(parsed)) return parsed;

  const match = value
    .trim()
    .match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (!match) return null;

  const [, day, monthName, year] = match;
  const monthIndex = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ].indexOf(monthName.toLowerCase());

  if (monthIndex < 0) return null;
  return new Date(Number(year), monthIndex, Number(day)).getTime();
}
