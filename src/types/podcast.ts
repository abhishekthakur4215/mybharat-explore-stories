export type PodcastApiGuest = {
  name?: string;
  designation?: string;
  intro?: string;
  thumb?: string;
  location?: string;
};

/**
 * Flexible shape covering get-podcast / SEO / list-podcasts payloads.
 * Plugin responses vary; mappers pick the first non-empty field.
 */
export type PodcastApiItem = {
  encoded_id?: string;
  podcast_key?: string;
  podcast_id?: string | number;
  post_id?: string | number;
  id?: string | number;
  slug?: string;
  post_name?: string;
  title?: string;
  post_title?: string;
  description?: string;
  short_description?: string;
  shortDescription?: string;
  post_content?: string;
  content?: string;
  excerpt?: string;
  thumbnail?: string;
  featured_image?: string;
  image?: string;
  publish_date?: string;
  posted_date?: string;
  post_date?: string;
  published_date?: string;
  published_at?: string;
  date?: string;
  video_type?: string;
  video_link?: string;
  video_file?: string;
  interviewer_name?: string;
  interviewer_designation?: string;
  interviewer_thumb?: string;
  interviewer_image?: string;
  interviewer_toggle?: string | number | boolean;
  guest_toggle?: string | number | boolean;
  author_name?: string;
  author?: string;
  created_by?: string;
  guests?: PodcastApiGuest[];
  views?: number | string;
  view_count?: number | string;
  views_count?: number | string;
  likes?: number | string;
  like_count?: number | string;
  likes_count?: number | string;
  duration?: string;
  episode?: string | number;
  episode_number?: string | number;
  tags?: string[];
  categories?: string[];
  status?: string | number;
};

export type PodcastListingMeta = {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
};

export type PodcastListingResponse = {
  podcasts?: PodcastApiItem[];
  data?: PodcastApiItem[] | { podcasts?: PodcastApiItem[]; items?: PodcastApiItem[] };
  items?: PodcastApiItem[];
  results?: PodcastApiItem[];
  total?: number;
  page?: number;
  limit?: number;
  meta?: PodcastListingMeta;
  status_code?: number;
  success?: boolean;
};

export type PodcastListPage = {
  items: PodcastApiItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
