import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';
import {
  encodeArticleIdParam,
  encodeBlogIdParam,
} from '@/lib/id-crypto';

import {
  buildArticleEditHref,
  buildPodcastEditHref,
  buildPodcastUploadHref,
  buildWrittenStoryCreateHref,
  buildWrittenStoryEditHref,
  resolveAdminWrittenStoryBlogId,
} from './edit-hrefs';

describe('edit-hrefs', () => {
  it('builds written story create href with optional type', () => {
    expect(buildWrittenStoryCreateHref()).toBe(ADMIN_CREATE_ROUTES.written);
    expect(buildWrittenStoryCreateHref('article')).toBe(
      `${ADMIN_CREATE_ROUTES.written}?type=article`,
    );
  });

  it('builds encoded written story edit href with type', () => {
    expect(buildWrittenStoryEditHref(504)).toBe(
      `${ADMIN_CREATE_ROUTES.written}?id=${encodeBlogIdParam(504)}&type=written`,
    );
  });

  it('builds encoded article edit href with type', () => {
    expect(buildArticleEditHref(42)).toBe(
      `${ADMIN_CREATE_ROUTES.written}?id=${encodeArticleIdParam(42)}&type=article`,
    );
  });

  it('builds podcast upload and edit hrefs', () => {
    expect(buildPodcastUploadHref()).toBe(
      `${ADMIN_CREATE_ROUTES.podcast}?type=podcast`,
    );
    expect(buildPodcastEditHref('enc-1')).toBe(
      `${ADMIN_CREATE_ROUTES.podcast}?id=enc-1&type=podcast`,
    );
  });

  it('strips written- prefix for admin row ids', () => {
    expect(resolveAdminWrittenStoryBlogId('written-101')).toBe(101);
    expect(resolveAdminWrittenStoryBlogId('101')).toBe(101);
  });
});
