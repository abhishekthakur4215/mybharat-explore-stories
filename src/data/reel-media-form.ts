export const REEL_MEDIA_CATEGORIES = [
  'Volunteering',
  'Community Outreach',
  'Events',
  'Experiential Learning',
  'Youth Leadership',
  'Skill Development',
] as const;

export const CREATOR_TYPES = [
  'MY Bharat Volunteer',
  'Youth Leader',
  'Partner Organization',
  'Guest Contributor',
] as const;

/** File input `accept` for blog/article/podcast cover and thumbnail uploads. */
export const COVER_IMAGE_ACCEPT =
  '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

export const COVER_IMAGE_TYPE_LABEL = 'JPG, JPEG, PNG, WEBP';

export type MediaUploadFile = {
  id: string;
  name: string;
  sizeLabel: string;
  /** Remote CDN/absolute URL for an already-uploaded cover (edit prefill). */
  previewUrl?: string;
  /** Local File retained for Yuva/S3 upload (Blog cover). */
  file?: File;
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
