import { stripHtmlText } from '@/lib/validation/written-story';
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
const TITLE_MAX = 200;
const SHORT_DESC_MIN = 20;
const SHORT_DESC_MAX = 2000;
const ABOUT_MIN = 40;

function requiredMessage(label: string): string {
  return `${label} is required.`;
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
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
      errors.categories = 'Select at least one category / tag.';
    }

    if (values.thumbnailCount < 1) {
      errors.thumbnail = 'Podcast thumbnail is required.';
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
    }
  }

  if (step === 3 || mode === 'publish') {
    const aboutText = stripHtmlText(values.aboutHtml);
    if (!aboutText) {
      errors.about = requiredMessage('About the episode');
    } else if (containsBlockedHtmlPayload(values.aboutHtml)) {
      errors.about = BLOCKED_CONTENT_MSG;
    } else if (aboutText.length < ABOUT_MIN) {
      errors.about = `About the episode must be at least ${ABOUT_MIN} characters.`;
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
