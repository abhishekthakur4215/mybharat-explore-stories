import type { BlogApiItem } from '@/types/blog';

export const sampleBlogItem: BlogApiItem = {
  blog_id: 101,
  blog_title: 'Learning Today, Leading Tomorrow',
  blog_description:
    '<p>A volunteer journey across India with enough text to showcase youth leadership and community transformation in real time across different states and rural villages, empowering citizens through digital initiatives.</p>',
  category_id: 1,
  category_name: 'Volunteering',
  blog_cover_image: '/images/story.jpg',
  posted_date: '2026-07-15',
  blog_status: 1,
  author_user_id: 1,
  author_user_mbp_id: 'MBP1',
  author_name: 'Sneha Verma',
  blog_post_code: 9001,
  author_address: 'New Delhi, Delhi',
  author_state: 'DELHI',
  author_city: 'New Delhi',
};

export const samplePendingBlogItem: BlogApiItem = {
  ...sampleBlogItem,
  blog_id: 102,
  blog_title: 'Pending Story Draft',
  blog_status: 3,
  blog_post_code: 9002,
};
