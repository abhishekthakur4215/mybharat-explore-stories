'use client';

import { useState } from 'react';

import styles from './detail-share.module.css';

type DetailShareBarProps = {
  shareLabel?: string;
  likeLabel?: string;
  title?: string;
};

type SharePlatform = 'whatsapp' | 'linkedin' | 'facebook';

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" width="20" height="20" aria-hidden="true">
      <path d="M10 0C4.477 0 0 4.477 0 10c0 1.77.464 3.43 1.275 4.87L0 20l5.29-1.24A9.96 9.96 0 0010 20c5.523 0 10-4.477 10-10S15.523 0 10 0zm5.29 14.21c-.22.62-1.28 1.19-1.77 1.27-.45.07-1.04.1-1.68-.1-.39-.12-.89-.3-1.53-.59-2.69-1.17-4.44-3.9-4.57-4.08-.13-.18-1.09-1.45-1.09-2.77 0-1.32.69-1.97.94-2.24.25-.27.54-.34.72-.34.18 0 .36 0 .52.01.17.01.39-.06.6.46.22.52.74 1.81.8 1.94.07.13.11.28.02.45-.09.17-.13.28-.26.43-.13.15-.28.33-.4.44-.13.12-.27.25-.12.49.15.24.66 1.09 1.42 1.76.98.87 1.8 1.14 2.05 1.27.25.13.4.11.54-.07.15-.18.62-.72.79-.97.17-.25.34-.21.57-.13.23.09 1.46.69 1.71.81.25.13.42.19.48.29.07.1.07.58-.15 1.2z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" width="20" height="20" aria-hidden="true">
      <path d="M20 10c0-5.523-4.477-10-10-10S0 4.477 0 10c0 4.991 3.657 9.128 8.438 9.878v-6.987H5.898V10h2.54V7.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V10h2.773l-.443 2.89h-2.33v6.988C16.343 19.128 20 14.991 20 10z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" width="20" height="20" aria-hidden="true">
      <path d="M18.52 0H1.48C.66 0 0 .645 0 1.44v17.12C0 19.355.66 20 1.48 20h17.04c.82 0 1.48-.645 1.48-1.44V1.44C20 .645 19.34 0 18.52 0zM5.93 17.04H2.96V7.5h2.97v9.54zM4.45 6.2a1.72 1.72 0 110-3.44 1.72 1.72 0 010 3.44zm12.59 10.84h-2.97v-4.64c0-1.11-.02-2.53-1.54-2.53-1.54 0-1.78 1.2-1.78 2.45v4.72H7.78V7.5h2.85v1.3h.04c.4-.75 1.37-1.54 2.82-1.54 3.01 0 3.57 1.98 3.57 4.56v5.22z" />
    </svg>
  );
}

function OutlineHeartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="20" height="20" aria-hidden="true">
      <path
        d="M12.62 20.81c-.34.12-.9.12-1.24 0C8.48 19.82 2 15.69 2 8.69 2 5.6 4.49 3.1 7.56 3.1c1.82 0 3.43.88 4.44 2.24C13.01 3.98 14.63 3.1 16.44 3.1 19.51 3.1 22 5.6 22 8.69c0 7-6.48 11.13-9.38 12.12z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FilledHeartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true">
      <path d="M12.62 20.81c-.34.12-.9.12-1.24 0C8.48 19.82 2 15.69 2 8.69 2 5.6 4.49 3.1 7.56 3.1c1.82 0 3.43.88 4.44 2.24C13.01 3.98 14.63 3.1 16.44 3.1 19.51 3.1 22 5.6 22 8.69c0 7-6.48 11.13-9.38 12.12z" />
    </svg>
  );
}

function getShareUrl(platform: SharePlatform, pageUrl: string, title: string): string {
  const encodedUrl = encodeURIComponent(pageUrl);
  const encodedTitle = encodeURIComponent(title);

  switch (platform) {
    case 'whatsapp':
      return `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
  }
}

function openShareWindow(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer,width=640,height=640');
}

export function DetailShareBar({
  shareLabel = 'Share this Story',
  likeLabel = 'Like this Story',
  title,
}: DetailShareBarProps) {
  const [liked, setLiked] = useState(false);

  const handleShare = (platform: SharePlatform) => {
    const pageUrl = window.location.href;
    const shareTitle =
      title?.trim() ||
      document.title ||
      'Check this out on MY Bharat';
    openShareWindow(getShareUrl(platform, pageUrl, shareTitle));
  };

  return (
    <div className={`ux4g-card ux4g-bg-neutral-elevated ${styles.shareBar}`}>
      <div className={styles.shareGroup}>
        <span
          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ${styles.shareLabel}`}
        >
          {shareLabel}
        </span>
        <div className={styles.shareIcons}>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="Share on WhatsApp"
            onClick={() => handleShare('whatsapp')}
          >
            <WhatsAppIcon />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="Share on LinkedIn"
            onClick={() => handleShare('linkedin')}
          >
            <LinkedInIcon />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="Share on Facebook"
            onClick={() => handleShare('facebook')}
          >
            <FacebookIcon />
          </button>
        </div>
      </div>
      <span className={styles.shareDivider} aria-hidden="true" />
      <div className={styles.likeGroup}>
        <span
          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ${styles.shareLabel}`}
        >
          {likeLabel}
        </span>
        <button
          type="button"
          className={`${styles.iconBtn} ${liked ? styles.iconBtnLiked : ''}`}
          aria-label={liked ? 'Unlike article' : 'Like article'}
          aria-pressed={liked}
          onClick={() => setLiked((prev) => !prev)}
        >
          {liked ? <FilledHeartIcon /> : <OutlineHeartIcon />}
        </button>
      </div>
    </div>
  );
}
