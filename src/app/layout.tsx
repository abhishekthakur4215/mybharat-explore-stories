import type { Metadata } from 'next';
import 'ux4g-web-components/styles.css';

import { PublicSiteChrome } from '@/components/ui/PublicSiteChrome';
import { Ux4gProvider } from '@/components/Ux4gProvider';
import {
  buildCdnAssetUrl,
  MY_BHARAT_FAVICON_PATH,
} from '@/constants/constants';
import { SITE_NAME } from '@/lib/constants';

import Providers from './providers';
import './globals.css';
import '@/styles/tokens.css';
import '@/styles/site-chrome.css';
/** Linked stylesheet (not inline) so CSP style-src-elem does not strip backgrounds. */
import '@/styles/public-backgrounds.css';

/**
 * Load Google fonts via <link>, not next/font/google.
 * Google sometimes returns extensionless `/l/font?kit=...` URLs that break
 * Next 16 Turbopack CI builds (`next/font/google queries have exactly one entry`).
 */
const GOOGLE_FONTS_STYLESHEET =
  'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600;700&family=Noto+Sans+Meetei+Mayek:wght@400;500;600;700&display=swap';

export const metadata: Metadata = {
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    'Discover inspiring success stories of young changemakers, volunteers, and innovators across India through MY Bharat.',
  icons: {
    icon: buildCdnAssetUrl(MY_BHARAT_FAVICON_PATH),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link href={GOOGLE_FONTS_STYLESHEET} rel="stylesheet" />
      </head>
      <body>
        <Ux4gProvider>
          <Providers>
            {/* Moderator admin pages skip this and render AdminHeader instead. */}
            <PublicSiteChrome>{children}</PublicSiteChrome>
          </Providers>
        </Ux4gProvider>
      </body>
    </html>
  );
}
