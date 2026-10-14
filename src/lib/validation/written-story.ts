import {
  BLOCKED_CONTENT_MSG,
  containsBlockedHtmlPayload,
  containsBlockedPlainText,
  containsMarkupOrCodeContent,
  decodeHtmlEntitiesForSanitize,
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
  authorBioPlain: string;
  bodyHtml: string;
  authorName: string;
  authorType: string;
  state: string;
  district: string;
  publishDate: string;
};

const TITLE_MIN = 3;
const TITLE_MAX = 100;
const ARTICLE_TITLE_MAX = 100;
const SHORT_DESC_MIN = 20;
const SHORT_DESC_MAX = 2000;
const ARTICLE_SHORT_DESC_MAX = 250;
const ARTICLE_BODY_MIN = 200;
const BLOG_BODY_MIN = 200;
const ARTICLE_BODY_MAX = 1000;
const BLOG_BODY_MAX = 5000;
const MAX_IMAGES = 5;
const AUTHOR_MAX = 120;
export const AUTHOR_BIO_MAX = 500;

export function stripHtmlText(html: string): string {
  return html
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, 'X')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Plain author bio for textarea display and API payloads (strips tags and entities). */
export function toPlainAuthorBio(raw: string): string {
  return stripHtmlText(decodeHtmlEntitiesForSanitize(raw ?? ''));
}

/**
 * Live-typing variant of {@link toPlainAuthorBio}. Strips HTML tags/entities but
 * preserves the user's spacing (no whitespace collapsing or trimming) so spaces
 * can be typed freely. Space collapsing/trimming is applied by `toPlainAuthorBio`
 * at prefill and when building the API payload.
 */
export function toTypingPlainAuthorBio(raw: string): string {
  return decodeHtmlEntitiesForSanitize(raw ?? '')
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, 'X')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '');
}

function requiredMessage(label: string): string {
  return `${label} is required.`;
}

function isBlogStoryType(storyType: string): boolean {
  return storyType.trim().toLowerCase() === 'blog';
}

function isArticleStoryType(storyType: string): boolean {
  return storyType.trim().toLowerCase() === 'article' || !isBlogStoryType(storyType);
}

export function validateWrittenStoryStep(
  step: 1 | 2 | 3,
  values: WrittenStoryFormValues,
  mode: 'next' | 'publish' | 'draft' = 'next',
  _isEditMode?: boolean,
): WrittenStoryErrors {
  const errors: WrittenStoryErrors = {};
  const isBlog = isBlogStoryType(values.storyType);
  const isArticle = isArticleStoryType(values.storyType);

  const maxTitle = isArticle ? ARTICLE_TITLE_MAX : TITLE_MAX;
  const maxShortDesc = isArticle ? ARTICLE_SHORT_DESC_MAX : SHORT_DESC_MAX;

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
    } else if (title.length > maxTitle) {
      errors.title = `Story title must be at most ${maxTitle} characters.`;
    }

    if (!isBlog) {
      const shortDescription = values.shortDescription.trim();
      const plainShortDesc = stripHtmlText(shortDescription);
      if (!plainShortDesc) {
        errors.shortDescription = requiredMessage('Short description');
      } else if (containsBlockedHtmlPayload(shortDescription)) {
        errors.shortDescription = BLOCKED_CONTENT_MSG;
      } else if (plainShortDesc.length < SHORT_DESC_MIN) {
        errors.shortDescription = `Short description must be at least ${SHORT_DESC_MIN} characters.`;
      } else if (plainShortDesc.length > maxShortDesc) {
        errors.shortDescription = `Short description must be at most ${maxShortDesc} characters.`;
      }

      if (values.tagCount < 1) {
        errors.tags = 'Add at least one tag related to the story.';
      }
    }

    const bioText = toPlainAuthorBio(values.authorBioHtml);
    if (bioText) {
      if (containsBlockedHtmlPayload(values.authorBioHtml)) {
        errors.authorBio = BLOCKED_CONTENT_MSG;
      } else if (bioText.length > AUTHOR_BIO_MAX) {
        errors.authorBio = `Author bio must be at most ${AUTHOR_BIO_MAX} characters.`;
      }
    }

    if (!values.category.trim()) {
      errors.category = requiredMessage('Category');
    }

    if (values.coverCount < 1) {
      errors.cover = requiredMessage('Cover image');
    }
  }

  if (step === 2 || mode === 'publish') {
    const bodyLabel = isBlog ? 'Blog description' : 'Story description';
    const bodyText = stripHtmlText(values.bodyHtml);
    const minBody = isBlog ? BLOG_BODY_MIN : ARTICLE_BODY_MIN;
    const maxBody = isBlog ? BLOG_BODY_MAX : ARTICLE_BODY_MAX;
    const bodyImageCount = (values.bodyHtml.match(/<img\b[^>]*>/gi) || []).length;

    if (!bodyText) {
      errors.body = requiredMessage(bodyLabel);
    } else if (containsBlockedHtmlPayload(values.bodyHtml)) {
      errors.body = BLOCKED_CONTENT_MSG;
    } else if (bodyText.length < minBody) {
      errors.body = `${bodyLabel} must be at least ${minBody} characters.`;
    } else if (bodyText.length > maxBody) {
      errors.body = `${bodyLabel} must be at most ${maxBody} characters.`;
    } else if (bodyImageCount > MAX_IMAGES) {
      errors.body = `Maximum ${MAX_IMAGES} images are allowed in the ${isBlog ? 'blog' : 'story'} description.`;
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
    } else if (title.length > maxTitle) {
      errors.title = `Story title must be at most ${maxTitle} characters.`;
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
