import type { Metadata } from 'next';
import { Noto_Sans, Noto_Sans_Meetei_Mayek } from 'next/font/google';
import 'ux4g-components-web/styles.css';

import Footer from '@/components/ui/Footer';
import Header from '@/components/ui/Header';
import { Ux4gProvider } from '@/components/Ux4gProvider';
import {
  buildCdnAssetUrl,
  MY_BHARAT_FAVICON_PATH,
  publicAssetCssUrl,
} from '@/constants/constants';
import { SITE_NAME } from '@/lib/constants';

import Providers from './providers';
import './globals.css';
import '@/styles/tokens.css';
import '@/styles/site-chrome.css';

const notoSans = Noto_Sans({
  variable: '--font-noto-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

/** MY Bharat header / mobile nav font (see `.site-header-font`). */
const notoMeeteiMayek = Noto_Sans_Meetei_Mayek({
  variable: '--font-noto-meetei-mayek',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

/** basePath-aware public backgrounds (CSS `url('/images/...')` ignores basePath). */
const publicBackgroundVars = `
:root {
  --bg-hero: ${publicAssetCssUrl('/images/hero/herobg.png')};
  --bg-story-card: ${publicAssetCssUrl('/images/featured/story-card-bg.png')};
  --bg-podcast: ${publicAssetCssUrl('/images/podcasts/podcast-bg.png')};
  --bg-page: ${publicAssetCssUrl('/images/common/page-bg.png')};
}
`.trim();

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
    <html
      lang="en"
      data-theme="light"
      className={`${notoSans.variable} ${notoMeeteiMayek.variable}`}
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: publicBackgroundVars }} />
      </head>
      <body>
        <Ux4gProvider>
          <Providers>
            <Header />
            {children}
            <Footer />
          </Providers>
        </Ux4gProvider>
      </body>
    </html>
  );
}
