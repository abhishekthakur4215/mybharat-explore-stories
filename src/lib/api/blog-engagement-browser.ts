/**
 * Browser blog engagement — same WP client as the server.
 * Host: NEXT_PUBLIC_WORDPRESS_BASE_URL + /wp-json/mybharat/v1
 */
export {
  addBlogLike as addBlogLikeBrowser,
  fetchBlogEngagement as getBlogEngagementBrowser,
  recordBlogView as recordBlogViewBrowser,
  removeBlogLike as removeBlogLikeBrowser,
} from '@/lib/api/blog-engagement';
