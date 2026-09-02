import type { Metadata } from 'next';

import { appBasePath, baseUrl, CDN_BASE_URL } from '@/constants/constants';
import {
  encodeArticleIdParam,
  encodeBlogIdParam,
} from '@/lib/id-crypto';
import {
  isStaticStorySlug,
  resolveArticleRouteId,
  resolveBlogRouteId,
} from '@/lib/id-crypto/route-id';
import { SITE_NAME } from '@/lib/constants';
import { clipShareDescription } from '@/lib/share/social-share-urls';
import { buildPodcastDetailHref } from '@/lib/api/podcast-config';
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

function originFromCanonical(canonical: string): string | undefined {
  try {
    return new URL(canonical).origin;
  } catch {
    return undefined;
  }
}

function resolveOgImageUrl(content: DetailPageContent): string | undefined {
  const src = content.imageSrc?.trim();
  if (!src) return undefined;
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith('//')) return `https:${src}`;

  const path = src.startsWith('/') ? src : `/${src}`;
  const cdn = CDN_BASE_URL.replace(/\/$/, '');
  if (cdn) return `${cdn}${path}`;

  const origin = baseUrl.replace(/\/$/, '');
  if (origin) return `${origin}${path}`;
  return undefined;
}

/** Canonical public URL for `/podcasts/[id]`. */
export function buildPodcastDetailCanonicalUrl(routeId: string): string {
  const trimmed = routeId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  return absoluteDetailUrl(buildPodcastDetailHref(trimmed));
}

/** Social/SEO metadata for story, article, and podcast detail pages. */
export function buildDetailPageMetadata(
  content: DetailPageContent,
  canonical: string,
): Metadata {
  const title = content.title;
  const description = clipShareDescription(content.description ?? '');
  const imageUrl = resolveOgImageUrl(content);
  const origin = originFromCanonical(canonical);
  const imageAlt = content.imageAlt?.trim() || title;
  const imageType = imageUrl?.match(/\.png(?:$|\?)/i)
    ? 'image/png'
    : imageUrl?.match(/\.webp(?:$|\?)/i)
      ? 'image/webp'
      : 'image/jpeg';

  return {
    title,
    description,
    ...(origin ? { metadataBase: new URL(origin) } : {}),
    alternates: { canonical },
    openGraph: {
      type: 'article',
      url: canonical,
      siteName: SITE_NAME,
      title,
      description,
      ...(imageUrl
        ? {
            images: [
              {
                url: imageUrl,
                secureUrl: imageUrl.replace(/^http:\/\//i, 'https://'),
                alt: imageAlt,
                width: 1200,
                height: 630,
                type: imageType,
              },
            ],
          }
        : {}),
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

export function buildPodcastDetailMetadata(
  routeId: string,
  content: DetailPageContent,
): Metadata {
  const canonical = buildPodcastDetailCanonicalUrl(routeId);
  return buildDetailPageMetadata(content, canonical);
}
