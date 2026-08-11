export const WRITTEN_STORY_TYPES = ['Article', 'Blog'] as const;

/** Category → allowed tags (create written story). Local fallback when CDN is down. */
export const WRITTEN_STORY_CATEGORY_TAGS = {
  Volunteering: [
    'NYV',
    'NSS',
    'Volunteer for Bharat',
    'Community Service',
    'Social Impact',
    'Blood Donation',
    'Cleanliness Drive',
    'Civic Participation',
  ],
  'Experiential Learning': [
    'Internship',
    'Industry Visit',
    'Apprenticeship',
    'On-the-Job Learning',
    'Field Exposure',
    'Corporate Learning',
    'Live Project',
  ],
  'Skill Development': [
    'Digital Skills',
    'AI',
    'Coding',
    'Cyber Security',
    'Financial Literacy',
    'Resume Building',
    'Career Guidance',
    'Soft Skills',
    'Employability',
  ],
  'Youth Leadership': [
    'Youth Club',
    'Leadership',
    'Public Speaking',
    'Mentorship',
    'Team Building',
    'Nation Building',
    'Campus Leader',
  ],
  'Innovation & Entrepreneurship': [
    'Startup',
    'Innovation',
    'Hackathon',
    'MSME',
    'Design Thinking',
    'Entrepreneurship',
    'Incubation',
    'Research',
  ],
  'Community Development': [
    'Women Empowerment',
    'Rural Development',
    'Community Outreach',
    'Inclusion',
    'Social Awareness',
    'Self Help Group',
    'Civic Engagement',
  ],
  'Environment & Sustainability': [
    'Tree Plantation',
    'Mission LiFE',
    'Swachh Bharat',
    'Water Conservation',
    'Plastic Free',
    'Climate Action',
    'Biodiversity',
    'Recycling',
  ],
  'Health & Wellness': [
    'Blood Donation',
    'Organ Donation',
    'Mental Health',
    'Yoga',
    'Fitness',
    'Nutrition',
    'Health Camp',
    'Awareness Drive',
  ],
  'Sports & Fitness': [
    'Fit India',
    'Marathon',
    'Cricket',
    'Football',
    'Kabaddi',
    'Athletics',
    'Yoga Day',
    'Adventure Sports',
  ],
  'Arts, Culture & Heritage': [
    'Dance',
    'Music',
    'Theatre',
    'Folk Art',
    'Heritage',
    'Literature',
    'Painting',
    'Cultural Festival',
  ],
  'Government Campaigns': [
    'MY Bharat',
    'Viksit Bharat',
    'Nation First',
    'Har Ghar Tiranga',
    'International Yoga Day',
    'Poshan Abhiyaan',
    'Ek Bharat Shreshtha Bharat',
    'Azadi Ka Amrit Mahotsav',
  ],
  'Success & Achievements': [
    'Inspiring Story',
    'Youth Icon',
    'Award Winner',
    'Best Practice',
    'Case Study',
    'Change Maker',
    'Community Hero',
  ],
} as const satisfies Record<string, readonly string[]>;

export type WrittenStoryCategoryTagsMap = Record<string, readonly string[]>;

export type WrittenStoryCategory =
  keyof typeof WRITTEN_STORY_CATEGORY_TAGS;

export const WRITTEN_STORY_CATEGORIES = Object.keys(
  WRITTEN_STORY_CATEGORY_TAGS,
) as WrittenStoryCategory[];

export function getWrittenStoryTagsForCategory(
  category: string,
  map: WrittenStoryCategoryTagsMap = WRITTEN_STORY_CATEGORY_TAGS,
): readonly string[] {
  if (!category) return [];
  return map[category] ?? [];
}

export function listWrittenStoryCategories(
  map: WrittenStoryCategoryTagsMap = WRITTEN_STORY_CATEGORY_TAGS,
): string[] {
  return Object.keys(map);
}

/**
 * Author Type master list.
 * - `value`: form + API code (stable slug — never put numeric ids in the select value)
 * - `label`: UI display text
 * - `id`: platform user_type / master id used only to resolve profile → value
 */
export const WRITTEN_AUTHOR_TYPE_OPTIONS = [
  { id: 6, value: 'nodal', label: 'Nodal' },
  { id: 18, value: 'youth', label: 'Youth' },
  { id: 51, value: 'partner', label: 'Partner' },
] as const;

export type WrittenAuthorTypeValue =
  (typeof WRITTEN_AUTHOR_TYPE_OPTIONS)[number]['value'];

/** @deprecated Prefer `WrittenAuthorTypeValue`; kept for older call sites. */
export type WrittenAuthorTypeLabel = WrittenAuthorTypeValue;

export const WRITTEN_AUTHOR_TYPES = WRITTEN_AUTHOR_TYPE_OPTIONS.map(
  (item) => item.value,
) as unknown as readonly [
  WrittenAuthorTypeValue,
  ...WrittenAuthorTypeValue[],
];

const DEFAULT_AUTHOR_TYPE: WrittenAuthorTypeValue = 'youth';

/** Resolve form/API author-type slug from profile type, API payload, or legacy labels. */
export function resolveWrittenAuthorTypeValue(
  value: string | number | null | undefined,
): WrittenAuthorTypeValue {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) return DEFAULT_AUTHOR_TYPE;

  const byValue = WRITTEN_AUTHOR_TYPE_OPTIONS.find((item) => item.value === raw);
  if (byValue) return byValue.value;

  const byId = WRITTEN_AUTHOR_TYPE_OPTIONS.find(
    (item) => String(item.id) === raw,
  );
  if (byId) return byId.value;

  const byLabel = WRITTEN_AUTHOR_TYPE_OPTIONS.find(
    (item) => item.label.toLowerCase() === raw,
  );
  if (byLabel) return byLabel.value;

  if (raw.includes('nodal')) return 'nodal';
  if (raw.includes('partner')) return 'partner';
  if (raw.includes('youth') || raw.includes('volunteer')) return 'youth';

  // Legacy getYouthProfile `user_type` (platform code, not author_type id).
  if (raw === '2') return 'youth';

  return DEFAULT_AUTHOR_TYPE;
}

/** @deprecated Use `resolveWrittenAuthorTypeValue`. */
export const resolveWrittenAuthorTypeLabel = resolveWrittenAuthorTypeValue;

export function writtenAuthorTypeLabel(
  value: string | number | null | undefined,
): string {
  const resolved = resolveWrittenAuthorTypeValue(value);
  return (
    WRITTEN_AUTHOR_TYPE_OPTIONS.find((item) => item.value === resolved)?.label ??
    'Youth'
  );
}

export function isWrittenAuthorTypeValue(
  value: string | null | undefined,
): value is WrittenAuthorTypeValue {
  return WRITTEN_AUTHOR_TYPE_OPTIONS.some((item) => item.value === value);
}
