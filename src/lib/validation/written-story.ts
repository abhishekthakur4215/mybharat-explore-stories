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

export type WrittenStoryField =
  | 'storyType'
  | 'title'
  | 'shortDescription'
  | 'category'
  | 'tags'
  | 'cover'
  | 'authorBio'
  | 'body'
  | 'authorName'
  | 'authorType'
  | 'state'
  | 'district'
  | 'publishDate';

export type WrittenStoryErrors = Partial<Record<WrittenStoryField, string>>;

export type WrittenStoryFormValues = {
  storyType: string;
  title: string;
  shortDescription: string;
  category: string;
  tagCount: number;
  coverCount: number;
  authorBioHtml: string;
  bodyHtml: string;
  authorName: string;
  authorType: string;
  state: string;
  district: string;
  publishDate: string;
};

const TITLE_MIN = 3;
const TITLE_MAX = 200;
const SHORT_DESC_MIN = 20;
const SHORT_DESC_MAX = 2000;
const BODY_MIN = 40;
const AUTHOR_MAX = 120;
const AUTHOR_BIO_MAX = 500;

export function stripHtmlText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function requiredMessage(label: string): string {
  return `${label} is required.`;
}

function isBlogStoryType(storyType: string): boolean {
  return storyType.trim().toLowerCase() === 'blog';
}

export function validateWrittenStoryStep(
  step: 1 | 2 | 3,
  values: WrittenStoryFormValues,
  mode: 'next' | 'publish' | 'draft' = 'next',
): WrittenStoryErrors {
  const errors: WrittenStoryErrors = {};
  const isBlog = isBlogStoryType(values.storyType);

  if (step === 1 || mode === 'publish') {
    if (!values.storyType.trim()) {
      errors.storyType = requiredMessage('Story type');
    }

    const title = values.title.trim();
    if (!title) {
      errors.title = requiredMessage('Story title');
    } else if (plainTextContentError(title)) {
      errors.title = plainTextContentError(title)!;
    } else if (title.length < TITLE_MIN) {
      errors.title = `Story title must be at least ${TITLE_MIN} characters.`;
    } else if (title.length > TITLE_MAX) {
      errors.title = `Story title must be at most ${TITLE_MAX} characters.`;
    }

    if (!isBlog) {
      const shortDescription = values.shortDescription.trim();
      if (!shortDescription) {
        errors.shortDescription = requiredMessage('Short description');
      } else if (plainTextContentError(shortDescription)) {
        errors.shortDescription = plainTextContentError(shortDescription)!;
      } else if (shortDescription.length < SHORT_DESC_MIN) {
        errors.shortDescription = `Short description must be at least ${SHORT_DESC_MIN} characters.`;
      } else if (shortDescription.length > SHORT_DESC_MAX) {
        errors.shortDescription = `Short description must be at most ${SHORT_DESC_MAX} characters.`;
      }

      if (values.tagCount < 1) {
        errors.tags = 'Add at least one tag related to the story.';
      }
    }

    if (!values.category.trim()) {
      errors.category = requiredMessage('Category');
    }

    if (isBlog) {
      const bioText = stripHtmlText(values.authorBioHtml);
      if (bioText) {
        if (containsBlockedHtmlPayload(values.authorBioHtml)) {
          errors.authorBio = BLOCKED_CONTENT_MSG;
        } else if (bioText.length > AUTHOR_BIO_MAX) {
          errors.authorBio = `Author bio must be at most ${AUTHOR_BIO_MAX} characters.`;
        }
      }
    }
    // Cover is optional for Article and Blog.
  }

  if (step === 2 || mode === 'publish') {
    const bodyLabel = isBlog ? 'Blog description' : 'Story description';
    const bodyText = stripHtmlText(values.bodyHtml);
    if (!bodyText) {
      errors.body = requiredMessage(bodyLabel);
    } else if (containsBlockedHtmlPayload(values.bodyHtml)) {
      errors.body = BLOCKED_CONTENT_MSG;
    } else if (bodyText.length < BODY_MIN) {
      errors.body = `${bodyLabel} must be at least ${BODY_MIN} characters.`;
    }
  }

  if (mode === 'draft') {
    const title = values.title.trim();
    if (!title) {
      errors.title = 'Add a story title before saving a draft.';
    } else if (plainTextContentError(title)) {
      errors.title = plainTextContentError(title)!;
    } else if (title.length < TITLE_MIN) {
      errors.title = `Story title must be at least ${TITLE_MIN} characters.`;
    }
    return errors;
  }

  if (step === 3 || mode === 'publish') {
    const authorName = values.authorName.trim();
    if (!authorName) {
      errors.authorName = requiredMessage('Author name');
    } else if (plainTextContentError(authorName)) {
      errors.authorName = plainTextContentError(authorName)!;
    } else if (authorName.length > AUTHOR_MAX) {
      errors.authorName = `Author name must be at most ${AUTHOR_MAX} characters.`;
    }

    if (!isBlog && !values.authorType.trim()) {
      errors.authorType = requiredMessage('Author type');
    }

    // Blog: state/district optional (profile/WP may omit ids; needed for article).
    if (!isBlog) {
      if (!values.state.trim()) {
        errors.state = requiredMessage('State');
      }

      if (!values.district.trim()) {
        errors.district = requiredMessage('District');
      }
    }

    if (!values.publishDate.trim()) {
      errors.publishDate = requiredMessage('Publish date');
    }
  }

  return errors;
}

export function firstErrorField(
  errors: WrittenStoryErrors,
  order: WrittenStoryField[],
): WrittenStoryField | null {
  for (const field of order) {
    if (errors[field]) return field;
  }
  return null;
}
