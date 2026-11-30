/** Content kinds supported by the Success Stories featured-placement API. */
export type FeaturedContentType = 'article' | 'blog' | 'podcast' | 'reel';

/** Placement row from POST /stories/v1/* featured endpoints. */
export type FeaturedContent = {
  id: number;
  content_type: FeaturedContentType;
  content_id: number;
  category: string;
  position: number;
  featured: boolean;
  from_date: string;
  to_date: string;
  /** 1 = active, 0 = inactive (mirrors `featured`). */
  status?: number;
  tenant_id?: string | null;
  submitted_by?: string | null;
  reject_reason?: string | null;
  posted_by?: string | null;
  featured_by?: string | null;
  featured_at?: string | null;
  approved_at?: string | null;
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
  /** Filter placements still valid on/after this date (YYYY-MM-DD). */
  from_date?: string;
  /** Filter placements still valid on/before this date (YYYY-MM-DD). */
  to_date?: string;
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

/** `data.debugging_details` of the 201 queued response from POST /post-featured. */
export type FeaturedQueuedData = {
  debugging_details?: {
    rmq_name?: string;
    payload?: Record<string, unknown>;
  };
};
/**
 * post-featured is asynchronous: the placement is queued, the row is written later.
 * `queued: true` means accepted for processing, not stored.
 */
export type FeaturedQueuedResult = {
  queued: true;
  rmq_name?: string;
};
/** Identifies the placement to unfeature (soft-off via toggle-featured). */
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
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMIT_EXCEEDED'
  | 'REEL_NOT_APPROVED'
  | 'REEL_NOT_FOUND'
  | string;

export type FeaturedApiError = Error & {
  status: number;
  error_code?: FeaturedErrorCode;
  errors?: Record<string, unknown>;
};

/** Backend newsletter-style envelope (`status_code` + `data`). */
export type FeaturedApiEnvelope<T> = {
  status_code?: number;
  data?: T | FeaturedErrorData;
  message?: string;
  request_time?: number;
  total_execution_time?: number;
};

/** Legacy/test envelope with a top-level `success` flag. */
export type FeaturedLegacyEnvelope<T> = {
  success: boolean;
  message?: string;
  data?: T;
  error_code?: FeaturedErrorCode;
  errors?: Record<string, unknown>;
};

export type FeaturedErrorData = {
  error_code?: FeaturedErrorCode;
  errors?: Record<string, unknown>;
};

export type FeaturedEnvelope<T> = FeaturedApiEnvelope<T> &
  Partial<FeaturedLegacyEnvelope<T>>;
