export type BlogApiItem = {
  blog_id: number;
  blog_title: string;
  blog_description: string;
  category_id: number;
  category_name: string;
  blog_cover_image: string;
  posted_date: string;
  blog_status: number;
  author_user_id: number;
  author_user_mbp_id: string;
  author_name: string;
  blog_post_code: number;
  author_img?: string;
  author_bio?: string;
  author_address?: string;
  author_country?: string;
  /** Present on WP / fuller CDN exports (see mybharat_blog_frontend). */
  author_state?: string;
  author_state_id?: number | string;
  author_city?: string;
  author_city_id?: number | string;
  author_district?: string;
  state?: string;
  district?: string;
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
  /** Optional location for journey filters (from author_address). */
  location?: string;
  blogPostCode?: number;
  href: string;
};

export type ChangeStorySideCard = BlogStoryCard & {
  variant: 'lavender' | 'blue';
};
