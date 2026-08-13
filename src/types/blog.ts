export type BlogApiItem = {
  blog_id: number;
  blog_title: string;
  blog_description: string;
  /** WP may send number, numeric string, or empty string. */
  category_id: number | string;
  category_name: string;
  blog_cover_image: string;
  posted_date: string;
  blog_status: number;
  author_user_id: number | string;
  author_user_mbp_id: string;
  author_name: string;
  blog_post_code: number;
  author_img?: string;
  author_bio?: string;
  author_address?: string;
  author_country?: string;
  author_country_id?: number | string;
  author_gender?: string;
  /** Present on WP / fuller CDN exports (see mybharat_blog_frontend). */
  author_state?: string;
  author_state_id?: number | string;
  author_city?: string;
  author_city_id?: number | string;
  author_district?: string;
  author_district_id?: number | string;
  is_admin?: number;
  state?: string;
  district?: string;
  /** Comma-separated or array tags from WP. */
  tag_name?: string;
  tag_id?: string | number;
  tags?: string[];
};

/**
 * Payload for POST /post-blog (create / duplicate).
 * Matches the platform post-blog body; duplicate uses blog_status 4 (draft).
 */
export type CreateBlogPayload = {
  blog_title: string;
  blog_status: number;
  blog_description: string;
  category_id: number | string;
  category_name: string;
  blog_cover_image: string;
  author_address?: string;
  author_bio?: string;
  author_city?: string;
  author_city_id?: number | string;
  author_district?: string;
  author_district_id?: number | string;
  author_country?: string;
  author_country_id?: number | string;
  author_gender?: string;
  author_img?: string;
  author_name?: string;
  author_state?: string;
  author_state_id?: number | string;
  author_user_id?: number | string;
  author_user_mbp_id?: string;
  is_admin?: number;
  /** Comma-separated tag ids when multiple tags are selected. */
  tag_id?: string;
  /** Comma-separated tag names when multiple tags are selected. */
  tag_name?: string;
  /** YYYY-MM-DD; set to today for duplicate drafts. */
  posted_date?: string;
};

export type BlogApiError = Error & {
  status: number;
  error_code?: string;
  errors?: Record<string, unknown>;
};

/** POST /fetch-blog-engagement */
export type BlogEngagement = {
  blog_id: number;
  view_count: number;
  like_count: number;
  liked_by_me: boolean;
};

/** POST /add-blog-like or POST /remove-blog-like */
export type BlogLikeMutation = {
  blog_id: number;
  liked_by_me: boolean;
  /** Omit when WP does not return a count — UI then increments locally. */
  like_count?: number;
  /** Present only if WP still sends it; like/unlike usually omit this. */
  view_count?: number;
};

/** POST /record-blog-view */
export type BlogViewRecord = {
  blog_id: number;
  /** Omit when WP does not return a count — UI keeps the fetched total. */
  view_count?: number;
};

/**
 * Payload for POST /update-blog content edit (blogs frontend parity).
 * Only the form-editable fields — author profile fields stay as stored on WP.
 * `posted_date` is always today and not user-editable.
 */
export type UpdateBlogContentPayload = {
  blog_id: number;
  blog_status: number;
  blog_title: string;
  blog_description: string;
  author_bio: string;
  blog_cover_image: string;
  category_id: number | string;
  category_name: string;
  /** Comma-separated tag ids when multiple tags are selected. */
  tag_id?: string;
  /** Comma-separated tag names when multiple tags are selected. */
  tag_name?: string;
  /** YYYY-MM-DD — always today on edit save. */
  posted_date: string;
  status_changed_by?: string;
};

export type BlogListingResponse = {
  blogs: BlogApiItem[];
  total: number;
  pagination: {
    total: number;
    per_page: number;
    current_page: number;
    total_pages: number;
  };
  generated_at: string;
};

export type BlogStoryCard = {
  id: string;
  tag: string;
  title: string;
  description: string;
  author: string;
  date: string;
  imageSrc: string;
  imageAlt: string;
  /** Optional location for journey cards (CDN `district` + `state`). */
  location?: string;
  blogPostCode?: number;
  href: string;
};

export type ChangeStorySideCard = BlogStoryCard & {
  variant: 'lavender' | 'blue';
};
