import {
  buildBlogDetailHref,
  buildCdnUrl,
  getBlogCdnHostname,
} from '@/lib/api/blog-config';
import { encodeBlogIdParam } from '@/lib/id-crypto';

describe('blog-config helpers', () => {
  it('builds absolute CDN urls and keeps absolute paths', () => {
    expect(buildCdnUrl('https://example.com/a.jpg')).toBe(
      'https://example.com/a.jpg',
    );
    expect(buildCdnUrl('/cover.jpg')).toMatch(/\/cover\.jpg$/);
    expect(buildCdnUrl('')).toMatch(/story-1\.jpg$/);
  });

  it('builds obfuscated detail href from numeric id', () => {
    expect(buildBlogDetailHref({ id: '101' })).toBe(
      `/stories/${encodeBlogIdParam(101)}`,
    );
    expect(buildBlogDetailHref({ id: '101', blogPostCode: 9 })).toContain(
      encodeBlogIdParam(101),
    );
  });

  it('returns CDN hostname', () => {
    expect(typeof getBlogCdnHostname()).toBe('string');
    expect(getBlogCdnHostname().length).toBeGreaterThan(0);
  });
});
