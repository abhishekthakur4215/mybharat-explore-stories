import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';
import {
  encodeArticleIdParam,
  encodeBlogIdParam,
} from '@/lib/id-crypto';

import {
  buildArticleEditHref,
  buildWrittenStoryCreateHref,
  buildWrittenStoryEditHref,
  resolveAdminWrittenStoryBlogId,
} from './edit-hrefs';

describe('edit-hrefs', () => {
  it('builds clean written story create href without query params', () => {
    expect(buildWrittenStoryCreateHref()).toBe(ADMIN_CREATE_ROUTES.written);
    expect(buildWrittenStoryCreateHref()).not.toContain('?');
  });

  it('builds encoded written story edit href', () => {
    expect(buildWrittenStoryEditHref(504)).toBe(
      `${ADMIN_CREATE_ROUTES.written}?id=${encodeBlogIdParam(504)}`,
    );
  });

  it('builds encoded article edit href', () => {
    expect(buildArticleEditHref(42)).toBe(
      `${ADMIN_CREATE_ROUTES.written}?id=${encodeArticleIdParam(42)}`,
    );
  });

  it('strips written- prefix for admin row ids', () => {
    expect(resolveAdminWrittenStoryBlogId('written-101')).toBe(101);
    expect(resolveAdminWrittenStoryBlogId('101')).toBe(101);
  });
});
