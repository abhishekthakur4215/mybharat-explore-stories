/** Create-article payload (snake_case) for POST /articles/post-article. */
export type ArticleTag = {
  id: number;
  name: string;
};

export type CreateArticlePayload = {
  article_title: string;
  category_id: number;
  category_name: string;
  /** Stored in `vms_articles.tags` JSON. */
  tags: ArticleTag[];
  article_upload_path: string;
  article_description: string;
  article_summary: string;
  posted_date: string;
  author_user_id: number;
  author_name: string;
  author_img: string;
  author_bio: string;
  author_type: string;
  author_state_id: number;
  author_state: string;
  author_district_id: number;
  author_district: string;
  /**
   * Status codes used by create/list/admin:
   * `4` or `0` = draft · `3` = pending · `1` = published · `2` = rejected.
   */
  article_status: number;
  /** Portal tenant — also sent as `x-tenant-id` header. */
  tenantId?: string;
};

/** List filters for POST /articles. Empty strings are omitted by the client. */
export type ListArticlesParams = {
  page?: number;
  /** Page size (API field name is `offset`; default 20, max 100). */
  offset?: number;
  article_status?: number | string;
  article_title?: string;
  category_name?: string;
  author_name?: string;
  author_country?: string;
  author_user_mbp_id?: string;
  /** Author state name(s) — single value or array. */
  author_state?: string | string[];
  /** Author district name(s) — single value or array. */
  author_district?: string | string[];
  from_date?: string;
  to_date?: string;
};

/**
 * Filters for POST /articles/my-articles (author comes from JWT).
 * Empty strings are omitted by the client.
 */
export type ListMyArticlesParams = {
  page?: number;
  /** Page size (API field name is `offset`; default 20, max 100). */
  offset?: number;
  article_status?: number | string | number[];
  article_title?: string;
  category_name?: string;
  /** When multiple categories are selected in My Stories. */
  category_names?: string[];
  tag_name?: string;
  author_name?: string;
  author_country?: string;
  author_state?: string;
  author_district?: string;
  from_date?: string;
  to_date?: string;
};

/** View/like counts on article list and get responses. */
export type ArticleEngagementSummary = {
  view_count: number;
  like_count: number;
  liked_by_me: boolean;
};

/** Article row from list/get responses (camelCase and/or snake_case from DB). */
export type ArticleApiItem = {
  id?: string | number;
  /** Numeric id used by the featured-placement API as `content_id`. */
  article_id?: number;
  tenantId?: string;
  authorId?: string;
  title?: string;
  slug?: string;
  summary?: string;
  content?: string;
  status?: string | number;
  tags?: Array<string | ArticleTag>;
  category?: string;
  category_name?: string;
  category_id?: number;
  tag_name?: string;
  tag_id?: number;
  author_name?: string;
  authorName?: string;
  author_user_id?: number;
  author_img?: string;
  author_bio?: string;
  publishedAt?: string | null;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  /** Extra fields some backends may include alongside camelCase. */
  article_title?: string;
  short_description?: string;
  shortDescription?: string;
  article_summary?: string;
  article_description?: string;
  article_upload_path?: string;
  article_cover_image?: string;
  cover_image?: string;
  article_status?: number;
  posted_date?: string;
  author_state?: string;
  author_state_id?: number;
  author_district?: string;
  author_district_id?: number;
  /** Present on newer list responses from POST /articles. */
  state_name?: string;
  district_name?: string;
  author_type?: string;
  /** View/like counts on list and get responses. */
  engagement?: ArticleEngagementSummary;
};

export type ArticlesListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ArticlesListResponse = {
  data: ArticleApiItem[];
  meta: ArticlesListMeta;
};

export type ArticlesApiError = Error & {
  status: number;
  error_code?: string;
  errors?: Record<string, unknown>;
};

/** POST /articles/fetch-article-engagement */
export type ArticleEngagement = ArticleEngagementSummary & {
  article_id: number;
};

/** POST /articles/like-article (201) or POST /articles/unlike-article (200). */
export type ArticleLikeMutation = {
  article_id: number;
  like_count: number;
  liked_by_me: boolean;
  user_id?: number;
  created_at?: string;
  /** Present only if upstream still sends it; like/unlike usually omit this. */
  view_count?: number;
};

/** POST /articles/record-article-view (201) */
export type ArticleViewRecord = {
  article_id: number;
  view_id: number;
  user_id: number;
  viewed_at: string;
  view_count: number;
};
