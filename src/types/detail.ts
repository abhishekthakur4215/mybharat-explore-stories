export type DetailContentType = 'story' | 'podcast' | 'change' | 'moment';

export type DetailHeroMediaType = 'image' | 'video' | 'reel';

export type ChangeDetailVariant = 'large' | 'lavender' | 'blue';

export type PodcastGuest = {
  name: string;
  role: string;
  location?: string;
  /** Guest/interviewer photo — omit when API has no thumb. */
  imageSrc?: string;
  imageAlt: string;
};

export type ArticleSection = {
  id: string;
  title: string;
  paragraphs: string[];
};

export type ArticleImagePair = {
  leftSrc: string;
  rightSrc: string;
  leftAlt: string;
  rightAlt: string;
};

/** Ordered article body chunks from rich HTML (text + inline images). */
export type DetailBodyBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'image'; src: string; alt: string };

export type DetailPageContent = {
  id: string;
  type: DetailContentType;
  /** Type chip on detail header (article + blog both use "Written Story"). */
  typeLabel?: string;
  tag: string;
  tags?: string[];
  title: string;
  description: string;
  body: string[];
  /** When present, prefer over `body` for story detail rendering (keeps inline images). */
  bodyBlocks?: DetailBodyBlock[];
  /** Rich HTML for About This Reel / similar sections (sanitized on render). */
  bodyHtml?: string;
  summaryTitle?: string;
  articleSections?: ArticleSection[];
  inlineImagePairs?: ArticleImagePair[];
  author: string;
  location: string;
  date: string;
  likes: string;
  /** Whether the signed-in user has liked this article or blog. */
  likedByMe?: boolean;
  /**
   * When true, detail chrome records views and posts likes via
   * like-article / unlike-article / record-article-view / fetch-article-engagement.
   * Set only for article-API mapped content (not WP stories / static pages).
   */
  enableArticleEngagement?: boolean;
  /**
   * Numeric `article_id` for engagement POST bodies.
   * Prefer `article_id` over UUID so engagement calls match list/detail URLs.
   */
  engagementArticleId?: string;
  /**
   * When true, detail chrome records views and posts likes via
   * add-blog-like / remove-blog-like / record-blog-view / fetch-blog-engagement.
   * Set only for WP blog-mapped `/stories/[id]` content.
   */
  enableBlogEngagement?: boolean;
  /** Numeric `blog_id` for WP engagement POST bodies. */
  engagementBlogId?: string;
  /** Author bio from blog API (`author_bio`). */
  authorBio?: string;
  /** Author avatar from blog API (`author_img`). */
  authorImageSrc?: string;
  duration?: string;
  readTime?: string;
  views?: string;
  episode?: string;
  guests?: PodcastGuest[];
  /** Podcast interviewer (API `interviewer_name` / designation). */
  interviewer?: PodcastGuest;
  imageSrc: string;
  imageAlt: string;
  heroMediaType: DetailHeroMediaType;
  changeVariant?: ChangeDetailVariant;
  relatedIds: string[];
  /** Populated for API-driven blog stories when static related lookup is unavailable. */
  relatedItems?: DetailPageContent[];
  /** Podcast playback — from API `video_type` + `video_link` / `video_file`. */
  videoType?: 'link' | 'file';
  videoSrc?: string;
  /** Numeric WP post id for podcast comment/view AJAX. */
  engagementPostId?: string | number;
  /** When true, detail chrome loads comments and increments views via podcast AJAX. */
  enablePodcastEngagement?: boolean;
  /**
   * When true, the reel detail page records a view, loads live counts and
   * enables like/unlike via the stories reels API (`id` is the reel id).
   * Set only for reels-API mapped `/moments/[id]` content.
   */
  enableReelEngagement?: boolean;
  status?: string | number;
};

export type BreadcrumbLabels = {
  section: string;
  sectionHref: string;
};
