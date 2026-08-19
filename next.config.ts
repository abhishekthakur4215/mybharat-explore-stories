import type { NextConfig } from 'next';

/** Self-contained — do not import from `src/` (missing in production Docker images). */
function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

function requireOneOfEnv(keys: string[], label: string): string {
  for (const key of keys) {
    const value = process.env[key]?.trim();
    if (value) return trimTrailingSlash(value);
  }
  throw new Error(`${label} is not configured`);
}

function commonCdnBaseUrl(): string {
  return requireOneOfEnv(
    ['NEXT_PUBLIC_CDN_BASE_URL', 'NEXT_PUBLIC_BLOG_CDN_BASE_URL'],
    'NEXT_PUBLIC_CDN_BASE_URL or NEXT_PUBLIC_BLOG_CDN_BASE_URL',
  );
}

function blogCdnBaseUrl(): string {
  const blogCdn = process.env.NEXT_PUBLIC_BLOG_CDN_BASE_URL?.trim();
  return trimTrailingSlash(blogCdn || commonCdnBaseUrl());
}

function hostnameFromBaseUrl(base: string, label: string): string {
  try {
    const normalized = base.startsWith('http') ? base : `https://${base}`;
    return new URL(normalized).hostname;
  } catch {
    throw new Error(`Invalid ${label}: ${base}`);
  }
}

function getBlogCdnHostname(): string {
  return hostnameFromBaseUrl(blogCdnBaseUrl(), 'blog CDN base URL');
}

function getCdnHostname(): string {
  return hostnameFromBaseUrl(commonCdnBaseUrl(), 'CDN base URL');
}

function getPodcastCdnHostname(): string {
  return getCdnHostname();
}

/** App mount path under the platform reverse proxy (e.g. /success-stories). */
const appBasePath =
  trimTrailingSlash(
    process.env.NEXT_PUBLIC_BASE_PATH ?? '/success-stories',
  ) || '/success-stories';

const nextConfig: NextConfig = {
  basePath: appBasePath,
  assetPrefix: appBasePath,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
  images: {
    /**
     * Serve public/CDN URLs as-is (no `/_next/image` optimizer).
     * Local paths get `basePath` via `AppImage` + `withAppBasePath` — required because
     * unoptimized skips Next’s basePath prefix (otherwise `/images/...` → 404 under
     * `/success-stories`). No runtime `loaderFile` (Docker often omits extra root files).
     */
    unoptimized: true,
    localPatterns: [
      // AppImage may pass either raw `/images/...` or basePath-prefixed paths
      { pathname: '/images/**' },
      { pathname: `${appBasePath}/images/**` },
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
