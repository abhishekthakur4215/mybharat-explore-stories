import type { ModerationSubmissionRow } from '@/types/moderation';

export type PublishingSettings = {
  publishStory: boolean;
  featuredStory: boolean;
  featuredPosition: string;
  visibleDays: number;
};

export const EMPTY_PUBLISHING_SETTINGS: PublishingSettings = {
  publishStory: false,
  featuredStory: false,
  featuredPosition: '',
  visibleDays: 30,
};

export const FEATURED_POSITION_OPTIONS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
] as const;

export const PUBLISHING_SETTINGS_STORAGE_KEY = 'ss-publishing-settings-v1';

export type PublishingSettingsMap = Record<string, PublishingSettings>;

export function readPublishingSettingsMap(): PublishingSettingsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PUBLISHING_SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PublishingSettingsMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writePublishingSettingsMap(map: PublishingSettingsMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PUBLISHING_SETTINGS_STORAGE_KEY,
      JSON.stringify(map),
    );
  } catch {
    // Ignore storage failures.
  }
}

export function getPublishingSettingsForRow(
  rowId: string,
  row?: ModerationSubmissionRow | null,
): PublishingSettings {
  const map = readPublishingSettingsMap();
  if (map[rowId]) return map[rowId];
  return {
    ...EMPTY_PUBLISHING_SETTINGS,
    publishStory: Boolean(row?.published),
  };
}
