import type { NextConfig } from 'next';
import {
  BLOG_CDN_BASE_URL,
  COMMON_CDN_BASE_URL,
  PODCAST_CDN_BASE_URL,
} from './src/constants/constants';

function getBlogCdnHostname(): string {
  const base = BLOG_CDN_BASE_URL || 'https://cdn-beta.mybharats.in';

  try {
    return new URL(base).hostname;
  } catch {
    return 'cdn-beta.mybharats.in';
  }
}

function getCdnHostname(): string {
  const base = COMMON_CDN_BASE_URL || 'https://cdn-beta.mybharats.in';
  try {
    return new URL(base.startsWith('http') ? base : `https://${base}`).hostname;
  } catch {
    return 'cdn-beta.mybharats.in';
  }
}

function getPodcastCdnHostname(): string {
  const base = PODCAST_CDN_BASE_URL || COMMON_CDN_BASE_URL || 'https://cdn-beta.mybharats.in';
  try {
    return new URL(base.startsWith('http') ? base : `https://${base}`).hostname;
  } catch {
    return 'cdn-beta.mybharats.in';
  }
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: getBlogCdnHostname(),
        pathname: '/blogs/**',
      },
      {
        protocol: 'https',
        hostname: getBlogCdnHostname(),
        pathname: '/users/**',
      },
      {
        protocol: 'https',
        hostname: getCdnHostname(),
        pathname: '/mybharat/**',
      },
      {
        protocol: 'https',
        hostname: getCdnHostname(),
        pathname: '/users/**',
      },
      {
        protocol: 'https',
        hostname: getPodcastCdnHostname(),
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
        pathname: '/vi/**',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        pathname: '/**',
      },
      // Author / uploaded media on AWS S3 (e.g. digisevek.s3.ap-south-2.amazonaws.com)
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
        pathname: '/users/**',
      },
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
        pathname: '/blogs/**',
      },
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
