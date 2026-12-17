import { CDN_BASE_URL } from '@/constants/constants';
import { encodeArticleIdParam, encodeBlogIdParam } from '@/lib/id-crypto';
import type { DetailPageContent } from '@/types/detail';

import {
  buildArticleDetailCanonicalUrl,
  buildArticleDetailMetadata,
  buildDetailPageMetadata,
  buildPodcastDetailCanonicalUrl,
  buildPodcastDetailMetadata,
  buildStoryDetailCanonicalUrl,
  buildStoryDetailMetadata,
} from './detail-page-metadata';

function cdnAssetUrl(path: string): string {
  const base = CDN_BASE_URL.replace(/\/+$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

const sampleCoverPath = '/cover.jpg';
const sampleCoverUrl = cdnAssetUrl(sampleCoverPath);

const sampleContent: DetailPageContent = {
  id: '1',
  type: 'story',
  tag: 'Youth',
  title: 'Yoga camp in the village',
  description: 'Youth lead a wellness session for their community.',
  body: ['Youth lead a wellness session for their community.'],
  author: 'Aishwarya',
  location: 'India',
  date: '24 Aug 2026',
  likes: '0',
  imageSrc: sampleCoverPath,
  imageAlt: 'Yoga camp',
  heroMediaType: 'image',
  relatedIds: [],
};

describe('detail-page-metadata', () => {
  it('builds encoded story canonical URL', () => {
    const canonical = buildStoryDetailCanonicalUrl('504', 504);
    expect(canonical).toContain(`/stories/${encodeBlogIdParam(504)}`);
    expect(canonical).not.toContain('/stories/504');
  });

  it('keeps static story slug in canonical URL', () => {
    expect(buildStoryDetailCanonicalUrl('creating-impact')).toContain(
      '/stories/creating-impact',
    );
  });

  it('builds encoded article canonical URL', () => {
    expect(buildArticleDetailCanonicalUrl(42)).toContain(
      `/articles/${encodeArticleIdParam(42)}`,
    );
  });

  it('includes Open Graph title, description, and thumbnail from NEXT_PUBLIC_CDN_BASE_URL', () => {
    const metadata = buildDetailPageMetadata(
      sampleContent,
      'https://example.test/success-stories/stories/abc',
    );
    expect(sampleCoverUrl).toContain(
      (process.env.NEXT_PUBLIC_CDN_BASE_URL ?? '').replace(/\/+$/, ''),
    );
    expect(metadata.openGraph).toMatchObject({
      title: 'Yoga camp in the village',
      description: 'Youth lead a wellness session for their community.',
      images: [
        {
          url: sampleCoverUrl,
          alt: 'Yoga camp',
        },
      ],
    });
    expect(metadata.twitter).toMatchObject({
      card: 'summary_large_image',
      images: [sampleCoverUrl],
    });
  });

  it('builds podcast canonical URL and OG thumbnail metadata', () => {
    const canonical = buildPodcastDetailCanonicalUrl('bridging-cultures');
    expect(canonical).toContain('/podcasts/bridging-cultures');

    const podcastContent: DetailPageContent = {
      ...sampleContent,
      id: 'bridging-cultures',
      type: 'podcast',
      title: 'Bridging Cultures Through Art',
      description: 'An episode about community art.',
      imageSrc: sampleCoverPath,
      imageAlt: 'Bridging Cultures Through Art',
      heroMediaType: 'video',
    };
    const metadata = buildPodcastDetailMetadata(
      'bridging-cultures',
      podcastContent,
    );
    expect(metadata.alternates?.canonical).toContain(
      '/podcasts/bridging-cultures',
    );
    expect(metadata.openGraph).toMatchObject({
      title: 'Bridging Cultures Through Art',
      description: 'An episode about community art.',
      images: [
        {
          url: sampleCoverUrl,
          alt: 'Bridging Cultures Through Art',
        },
      ],
    });
  });

  it('builds story and article detail metadata with png, webp, protocol-relative, and missing images', () => {
    const storyMeta = buildStoryDetailMetadata('creating-impact', {
      ...sampleContent,
      imageSrc: 'https://cdn.test/photo.png',
    });
    expect(storyMeta.alternates?.canonical).toContain('/stories/creating-impact');
    expect(storyMeta.openGraph?.images).toEqual([
      expect.objectContaining({ type: 'image/png' }),
    ]);

    const articleMeta = buildArticleDetailMetadata('custom-slug', {
      ...sampleContent,
      type: 'article',
      imageSrc: '//cdn.test/photo.webp',
    });
    expect(articleMeta.alternates?.canonical).toContain('/articles/custom-slug');
    expect(articleMeta.openGraph?.images).toEqual([
      expect.objectContaining({
        url: 'https://cdn.test/photo.webp',
        type: 'image/webp',
      }),
    ]);

    const noImgMeta = buildDetailPageMetadata(
      { ...sampleContent, imageSrc: '', description: '' },
      'not-a-valid-url',
    );
    expect(noImgMeta.metadataBase).toBeUndefined();
    expect(noImgMeta.openGraph?.images).toBeUndefined();
  });
});
