/** Content kinds supported by the Success Stories featured-placement API. */
export type FeaturedContentType = 'article' | 'blog' | 'podcast';

/** Placement row from POST /success-stories/v1/* featured endpoints. */
export type FeaturedContent = {
  id: number;
  content_type: FeaturedContentType;
  content_id: number;
  category: string;
  position: number;
  featured: boolean;
  from_date: string;
  to_date: string;
  created_by: number | null;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
};

export type FeaturedListMeta = {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
};

/** Normalized pagination shape used by the client (API may return flat fields). */
export type FeaturedPaginatedData = {
  items: FeaturedContent[];
  meta: FeaturedListMeta;
};

/** Raw paginated payload when `per_page` is set on fetch-featured. */
export type FeaturedPaginatedApiData = {
  items: FeaturedContent[];
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export type FeaturedListParams = {
  category?: string;
  content_type?: FeaturedContentType;
  featured?: boolean;
  include_expired?: boolean;
  limit?: number;
  per_page?: number;
  page?: number;
};

export type CreateFeaturedPayload = {
  content_type: FeaturedContentType;
  content_id: number;
  category: string;
  position?: number;
  featured?: boolean;
  from_date: string;
  to_date: string;
  posted_by?: string;
  featured_by?: string;
  approved_at?: string;
};

export type UpdateFeaturedPayload = Partial<{
  content_type: FeaturedContentType;
  content_id: number;
  category: string;
  position: number;
  featured: boolean;
  from_date: string;
  to_date: string;
  featured_by: string;
}>;

export type RemoveFeaturedPayload = {
  id: number;
  content_type: FeaturedContentType;
  content_id: number;
  category: string;
};

export type ReorderFeaturedPayload = {
  category: string;
  ordered_ids: number[];
  featured_by?: string;
};

export type ToggleFeaturedPayload = {
  id: number;
  featured: boolean;
  featured_by?: string;
};

export type FeaturedErrorCode =
  | 'DUPLICATE_FEATURED_CONTENT'
  | 'DUPLICATE_POSITION'
  | 'FEATURED_LIMIT_EXCEEDED'
  | 'FEATURED_CONTENT_EXPIRED'
  | 'FEATURED_CONTENT_NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMIT_EXCEEDED'
  | string;

export type FeaturedApiError = Error & {
  status: number;
  error_code?: FeaturedErrorCode;
  errors?: Record<string, unknown>;
};

export type FeaturedEnvelope<T> = {
  success: boolean;
  message?: string;
  data?: T;
  error_code?: FeaturedErrorCode;
  errors?: Record<string, unknown>;
};
