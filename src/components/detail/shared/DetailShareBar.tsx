'use client';

import { useState } from 'react';
import Cookies from 'js-cookie';

import {
  FacebookShareIcon,
  LikedIcon,
  LinkedInShareIcon,
  UnlikeIcon,
  WhatsAppShareIcon,
} from '@/components/icons/CommonDetailIcons';
import { redirectToPlatformRegister } from '@/lib/auth/route-guard';

import styles from './detail-share.module.css';

type DetailShareBarProps = {
  shareLabel?: string;
  likeLabel?: string;
  title?: string;
};

type SharePlatform = 'whatsapp' | 'linkedin' | 'facebook';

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

  const handleLike = () => {
    const token = Cookies.get('token')?.trim();
    if (!token) {
      redirectToPlatformRegister();
      return;
    }
    setLiked((prev) => !prev);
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
            <WhatsAppShareIcon />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="Share on LinkedIn"
            onClick={() => handleShare('linkedin')}
          >
            <LinkedInShareIcon />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="Share on Facebook"
            onClick={() => handleShare('facebook')}
          >
            <FacebookShareIcon />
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
          onClick={handleLike}
        >
          {liked ? <LikedIcon /> : <UnlikeIcon />}
        </button>
      </div>
    </div>
  );
}
