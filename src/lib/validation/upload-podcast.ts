import { stripHtmlText } from '@/lib/validation/written-story';
import { MAX_PODCAST_GUESTS } from '@/data/podcast-form';
import {
  BLOCKED_CONTENT_MSG,
  containsBlockedHtmlPayload,
  containsBlockedPlainText,
  containsMarkupOrCodeContent,
  MARKUP_NOT_ALLOWED_MSG,
} from '@/utils/sanitizeBlogHtml';

function plainTextContentError(value: string): string | null {
  if (containsBlockedHtmlPayload(value)) return BLOCKED_CONTENT_MSG;
  if (containsMarkupOrCodeContent(value)) return MARKUP_NOT_ALLOWED_MSG;
  if (containsBlockedPlainText(value)) return BLOCKED_CONTENT_MSG;
  return null;
}

export type UploadPodcastField =
  | 'title'
  | 'shortDescription'
  | 'categories'
  | 'thumbnail'
  | 'podcastLink'
  | 'about'
  | 'publishDate';

export type UploadPodcastErrors = Partial<Record<UploadPodcastField, string>>;

export type UploadPodcastFormValues = {
  title: string;
  shortDescription: string;
  categoryCount: number;
  thumbnailCount: number;
  podcastLink: string;
  aboutHtml: string;
  publishDate: string;
};

const TITLE_MIN = 3;
const TITLE_MAX = 100;
const SHORT_DESC_MIN = 20;
const SHORT_DESC_MAX = 250;
/** Same limits as article story description. */
const ABOUT_MIN = 40;
const ABOUT_MAX = 1000;
const LINK_CHECK_TIMEOUT_MS = 5000;

function requiredMessage(label: string): string {
  return `${label} is required.`;
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    if (url.username || url.password) return false;
    const host = url.hostname.trim().toLowerCase();
    if (!host || host === 'localhost') return false;
    if (!host.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

export function extractYouTubeVideoId(value: string): string | null {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return id || null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (url.searchParams.get('v')) return url.searchParams.get('v');
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') {
        return parts[1] || null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function isYouTubeHost(value: string): boolean {
  try {
    const host = new URL(value.trim()).hostname.replace(/^www\./i, '').toLowerCase();
    return (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be' ||
      host === 'youtube-nocookie.com'
    );
  } catch {
    return false;
  }
}

/** Returns an error message when the URL is unreachable; null when OK or unverifiable (CORS). */
export async function assertPodcastLinkReachable(
  value: string,
): Promise<string | null> {
  const link = value.trim();
  if (!isValidHttpUrl(link)) {
    return 'Enter a valid http(s) podcast URL.';
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), LINK_CHECK_TIMEOUT_MS);

  try {
    if (isYouTubeHost(link)) {
      const videoId = extractYouTubeVideoId(link);
      if (!videoId) {
        return 'Enter a valid YouTube video URL.';
      }
      const oembed = `https://www.youtube.com/oembed?url=${encodeURIComponent(link)}&format=json`;
      const response = await fetch(oembed, {
        method: 'GET',
        signal: controller.signal,
      });
      if (response.status === 404 || response.status === 401) {
        return 'This podcast link appears to be broken.';
      }
      if (!response.ok) {
        return 'This podcast link could not be verified.';
      }
      return null;
    }

    let response: Response;
    try {
      response = await fetch(link, {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
      });
    } catch {
      response = await fetch(link, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
      });
    }

    if (response.status === 404 || response.status === 410) {
      return 'This podcast link appears to be broken.';
    }
    if (response.status >= 400) {
      return 'This podcast link could not be verified.';
    }
    return null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export type PodcastGuestFieldValues = {
  name: string;
  location: string;
  designation: string;
};

/** Returns an error message when any guest text field contains blocked content. */
export function validatePodcastGuestFields(
  guests: PodcastGuestFieldValues[],
): string | null {
  if (guests.length > MAX_PODCAST_GUESTS) {
    return `You can add at most ${MAX_PODCAST_GUESTS} guests.`;
  }
  for (const guest of guests) {
    const nameError = plainTextContentError(guest.name);
    if (nameError) return nameError;
    const locationError = plainTextContentError(guest.location);
    if (locationError) return locationError;
    const designationError = plainTextContentError(guest.designation);
    if (designationError) return designationError;
  }
  return null;
}

export function validateUploadPodcastStep(
  step: 1 | 2 | 3,
  values: UploadPodcastFormValues,
  mode: 'next' | 'publish' | 'draft' = 'next',
): UploadPodcastErrors {
  const errors: UploadPodcastErrors = {};

  if (mode === 'draft') {
    const title = values.title.trim();
    if (!title) {
      errors.title = 'Add a podcast title before saving a draft.';
    } else if (plainTextContentError(title)) {
      errors.title = plainTextContentError(title)!;
    } else if (title.length < TITLE_MIN) {
      errors.title = `Podcast title must be at least ${TITLE_MIN} characters.`;
    } else if (title.length > TITLE_MAX) {
      errors.title = `Podcast title must be at most ${TITLE_MAX} characters.`;
    }
    return errors;
  }

  if (step === 1 || mode === 'publish') {
    const title = values.title.trim();
    if (!title) {
      errors.title = requiredMessage('Podcast title');
    } else if (plainTextContentError(title)) {
      errors.title = plainTextContentError(title)!;
    } else if (title.length < TITLE_MIN) {
      errors.title = `Podcast title must be at least ${TITLE_MIN} characters.`;
    } else if (title.length > TITLE_MAX) {
      errors.title = `Podcast title must be at most ${TITLE_MAX} characters.`;
    }

    const shortDescription = values.shortDescription.trim();
    const plainShortDesc = stripHtmlText(shortDescription);
    if (!plainShortDesc) {
      errors.shortDescription = requiredMessage('Short description');
    } else if (containsBlockedHtmlPayload(shortDescription)) {
      errors.shortDescription = BLOCKED_CONTENT_MSG;
    } else if (plainShortDesc.length < SHORT_DESC_MIN) {
      errors.shortDescription = `Short description must be at least ${SHORT_DESC_MIN} characters.`;
    } else if (plainShortDesc.length > SHORT_DESC_MAX) {
      errors.shortDescription = `Short description must be at most ${SHORT_DESC_MAX} characters.`;
    }

    if (values.categoryCount < 1) {
      errors.categories = requiredMessage('Category');
    }
  }

  if (step === 2 || mode === 'publish') {
    const link = values.podcastLink.trim();
    if (!link) {
      errors.podcastLink = requiredMessage('Podcast link');
    } else if (plainTextContentError(link)) {
      errors.podcastLink = plainTextContentError(link)!;
    } else if (!isValidHttpUrl(link)) {
      errors.podcastLink = 'Enter a valid http(s) podcast URL.';
    } else if (isYouTubeHost(link) && !extractYouTubeVideoId(link)) {
      errors.podcastLink = 'Enter a valid YouTube video URL.';
    }
  }

  if (step === 3 || mode === 'publish') {
    const aboutText = stripHtmlText(values.aboutHtml);
    const bodyImageCount = (values.aboutHtml.match(/<img\b[^>]*>/gi) || []).length;
    if (!aboutText) {
      errors.about = requiredMessage('About the episode');
    } else if (containsBlockedHtmlPayload(values.aboutHtml)) {
      errors.about = BLOCKED_CONTENT_MSG;
    } else if (aboutText.length < ABOUT_MIN) {
      errors.about = `About the episode must be at least ${ABOUT_MIN} characters.`;
    } else if (aboutText.length > ABOUT_MAX) {
      errors.about = `About the episode must be at most ${ABOUT_MAX} characters.`;
    } else if (bodyImageCount > 0) {
      errors.about = 'Images are not allowed in the episode description.';
    }

    if (mode === 'publish' && !values.publishDate.trim()) {
      errors.publishDate = requiredMessage('Publish date');
    }
  }

  return errors;
}

export function firstUploadPodcastErrorField(
  errors: UploadPodcastErrors,
  order: UploadPodcastField[],
): UploadPodcastField | null {
  for (const field of order) {
    if (errors[field]) return field;
  }
  return null;
}
