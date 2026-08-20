import { getCdnAssetUrl } from '@/utils/cdn';

export const CELEBRATING_STORIES_CONTENT = {
  label: 'Celebrating stories of',
} as const;

export const CELEBRATING_STORY_THEMES = [
  'Youth Leadership',
  'New Opportunities',
  'Real Experiences',
  'Skill Growth',
  'Community Impact',
  'MY Bharat Impact',
  'Nation Building',
] as const;

/** Homepage impact strip — Figma mobile stats (355:18848). */
export const IMPACT_STATS = [
  {
    id: 'youth-connected',
    value: '1.5Cr+',
    label: 'Youth Connected',
    iconSrc: getCdnAssetUrl('impact/people.svg'),
    glow: 'rgba(213, 17, 253, 0.18)',
  },
  {
    id: 'stories-shared',
    value: '50K+',
    label: 'Success Stories Shared',
    iconSrc: getCdnAssetUrl('impact/star.svg'),
    glow: 'rgba(17, 41, 253, 0.12)',
  },
  {
    id: 'opportunities',
    value: '10L+',
    label: 'Opportunities Completed',
    iconSrc: getCdnAssetUrl('impact/briefcase.svg'),
    glow: 'rgba(17, 229, 253, 0.16)',
  },
  {
    id: 'states',
    value: '36',
    label: 'States & UTs Impacted',
    iconSrc: getCdnAssetUrl('impact/location.svg'),
    glow: 'rgba(253, 17, 119, 0.16)',
  },
] as const;
