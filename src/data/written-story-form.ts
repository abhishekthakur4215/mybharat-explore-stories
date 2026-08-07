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

export const WRITTEN_AUTHOR_TYPES = [
  'MY Bharat Volunteer',
  'Youth Leader',
  'Partner Organization',
  'Guest Contributor',
] as const;
