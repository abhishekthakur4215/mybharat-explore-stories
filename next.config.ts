import type { NextConfig } from 'next';

/** Self-contained — do not import from `src/` (missing in production Docker images). */
function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

function commonCdnBaseUrl(): string {
  return trimTrailingSlash(
    process.env.NEXT_PUBLIC_CDN_BASE_URL ??
      process.env.NEXT_PUBLIC_BLOG_CDN_BASE_URL ??
      'https://cdn-beta.mybharats.in',
  );
}

function blogCdnBaseUrl(): string {
  return trimTrailingSlash(
    process.env.NEXT_PUBLIC_BLOG_CDN_BASE_URL ?? commonCdnBaseUrl(),
  );
}

function podcastCdnBaseUrl(): string {
  return trimTrailingSlash(
    process.env.NEXT_PUBLIC_PODCAST_CDN_BASE_URL ?? commonCdnBaseUrl(),
  );
}

function getBlogCdnHostname(): string {
  const base = blogCdnBaseUrl() || 'https://cdn-beta.mybharats.in';

  try {
    return new URL(base).hostname;
  } catch {
    return 'cdn-beta.mybharats.in';
  }
}

function getCdnHostname(): string {
  const base = commonCdnBaseUrl() || 'https://cdn-beta.mybharats.in';
  try {
    return new URL(base.startsWith('http') ? base : `https://${base}`).hostname;
  } catch {
    return 'cdn-beta.mybharats.in';
  }
}

function getPodcastCdnHostname(): string {
  const base =
    podcastCdnBaseUrl() || commonCdnBaseUrl() || 'https://cdn-beta.mybharats.in';
  try {
    return new URL(base.startsWith('http') ? base : `https://${base}`).hostname;
  } catch {
    return 'cdn-beta.mybharats.in';
  }
}

/** App mount path under the platform reverse proxy (e.g. /success-stories). */
const appBasePath =
  trimTrailingSlash(
    process.env.NEXT_PUBLIC_BASE_PATH ?? '/success-stories',
  ) || '/success-stories';

const nextConfig: NextConfig = {
  basePath: appBasePath,
  assetPrefix: appBasePath,
  images: {
    // Bypass `/_next/image` for public assets (fixes 400 under basePath / reverse proxy).
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    localPatterns: [
      {
        pathname: '/images/**',
      },
    ],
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
