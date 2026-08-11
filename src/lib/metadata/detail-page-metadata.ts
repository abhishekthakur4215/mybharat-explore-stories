import type { Metadata } from 'next';

import { appBasePath, baseUrl } from '@/constants/constants';
import {
  encodeArticleIdParam,
  encodeBlogIdParam,
} from '@/lib/id-crypto';
import {
  isStaticStorySlug,
  resolveArticleRouteId,
  resolveBlogRouteId,
} from '@/lib/id-crypto/route-id';
import type { DetailPageContent } from '@/types/detail';

function absoluteDetailUrl(pathSegment: string): string {
  const origin = baseUrl.replace(/\/$/, '');
  const base = appBasePath ? `${origin}${appBasePath}` : origin;
  const normalized = pathSegment.startsWith('/') ? pathSegment : `/${pathSegment}`;
  return `${base}${normalized}`;
}

/** Canonical public URL for `/stories/[id]` (encoded slug when numeric id is known). */
export function buildStoryDetailCanonicalUrl(
  routeId: string,
  resolvedBlogId?: number,
): string {
  const trimmed = routeId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  const segment = isStaticStorySlug(trimmed)
    ? trimmed
    : resolvedBlogId != null && resolvedBlogId > 0
      ? encodeBlogIdParam(resolvedBlogId)
      : trimmed;
  return absoluteDetailUrl(`/stories/${segment}`);
}

/** Canonical public URL for `/articles/[id]`. */
export function buildArticleDetailCanonicalUrl(resolvedArticleId: number): string {
  return absoluteDetailUrl(`/articles/${encodeArticleIdParam(resolvedArticleId)}`);
}

function resolveOgImageUrl(content: DetailPageContent): string | undefined {
  const src = content.imageSrc?.trim();
  if (!src) return undefined;
  if (/^https?:\/\//i.test(src)) return src;
  return undefined;
}

/** Social/SEO metadata for story and article detail pages. */
export function buildDetailPageMetadata(
  content: DetailPageContent,
  canonical: string,
): Metadata {
  const title = content.title;
  const description = content.description;
  const imageUrl = resolveOgImageUrl(content);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'article',
      url: canonical,
      title,
      description,
      ...(imageUrl ? { images: [{ url: imageUrl }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

export function buildStoryDetailMetadata(
  routeId: string,
  content: DetailPageContent,
): Metadata {
  const resolvedBlogId = resolveBlogRouteId(routeId);
  const canonical = buildStoryDetailCanonicalUrl(routeId, resolvedBlogId);
  return buildDetailPageMetadata(content, canonical);
}

export function buildArticleDetailMetadata(
  routeId: string,
  content: DetailPageContent,
): Metadata {
  const resolvedArticleId = resolveArticleRouteId(routeId);
  const canonical =
    resolvedArticleId > 0
      ? buildArticleDetailCanonicalUrl(resolvedArticleId)
      : absoluteDetailUrl(`/articles/${routeId.split('?')[0]?.split('#')[0]?.trim() ?? ''}`);
  return buildDetailPageMetadata(content, canonical);
}
