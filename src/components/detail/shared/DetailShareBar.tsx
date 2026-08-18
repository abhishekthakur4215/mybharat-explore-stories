'use client';

import { useEffect, useRef, useState } from 'react';
import Cookies from 'js-cookie';

import {
  FacebookShareIcon,
  LikedIcon,
  LinkedInShareIcon,
  UnlikeIcon,
  WhatsAppShareIcon,
} from '@/components/icons/CommonDetailIcons';
import {
  getArticleEngagementBrowser,
  likeArticleBrowser,
  unlikeArticleBrowser,
} from '@/lib/api/articles-engagement-client';
import {
  addBlogLikeBrowser,
  getBlogEngagementBrowser,
  removeBlogLikeBrowser,
} from '@/lib/api/blog-engagement-client';
import { redirectToPlatformRegister } from '@/lib/auth/route-guard';
import type { ArticlesApiError } from '@/types/articles';

import styles from './detail-share.module.css';

export type DetailShareEngagementChange = {
  likedByMe: boolean;
  likeCount?: number;
  viewCount?: number;
};

type DetailShareBarProps = {
  shareLabel?: string;
  likeLabel?: string;
  title?: string;
  /** When set, like/unlike hit the articles engagement API. */
  articleId?: string;
  /** When set (and no articleId), like/unlike hit the WP blog engagement API. */
  blogId?: string;
  initialLiked?: boolean;
  /**
   * When false, hide the like/unlike glyph until engagement is known
   * (avoids a brief Unlike flash before liked_by_me resolves).
   */
  likeReady?: boolean;
  showLike?: boolean;
  onEngagementChange?: (next: DetailShareEngagementChange) => void;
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

function getApiStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const status = (error as ArticlesApiError).status;
  return typeof status === 'number' ? status : undefined;
}

function readEngagementCounts(result: unknown): {
  likeCount?: number;
  viewCount?: number;
} {
  if (!result || typeof result !== 'object') return {};
  const record = result as Record<string, unknown>;
  const likeCount =
    typeof record.like_count === 'number' && Number.isFinite(record.like_count)
      ? Math.max(0, Math.trunc(record.like_count))
      : undefined;
  const viewCount =
    typeof record.view_count === 'number' && Number.isFinite(record.view_count)
      ? Math.max(0, Math.trunc(record.view_count))
      : undefined;
  return { likeCount, viewCount };
}

export function DetailShareBar({
  shareLabel = 'Share this Story',
  likeLabel = 'Like this Story',
  title,
  articleId,
  blogId,
  initialLiked = false,
  likeReady = true,
  showLike = true,
  onEngagementChange,
}: DetailShareBarProps) {
  const [liked, setLiked] = useState(Boolean(initialLiked));
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const userToggledRef = useRef(false);
  const liveId = articleId || blogId;
  const isBlog = Boolean(blogId) && !articleId;
  const liveIdRef = useRef(liveId);

  useEffect(() => {
    if (liveIdRef.current !== liveId) {
      liveIdRef.current = liveId;
      userToggledRef.current = false;
      pendingRef.current = false;
      setPending(false);
      setLiked(Boolean(initialLiked));
      return;
    }
    // Hydrate from server only until the user toggles (avoids clobbering optimistic UI).
    if (!userToggledRef.current && !pendingRef.current) {
      setLiked(Boolean(initialLiked));
    }
  }, [liveId, initialLiked]);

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

    if (!likeReady) return;

    if (!liveId) {
      userToggledRef.current = true;
      setLiked((prev) => !prev);
      return;
    }

    if (pendingRef.current) return;

    const nextLiked = !liked;
    userToggledRef.current = true;
    pendingRef.current = true;
    setLiked(nextLiked);
    setPending(true);

    void (async () => {
      try {
        const result = isBlog
          ? nextLiked
            ? await addBlogLikeBrowser(liveId)
            : await removeBlogLikeBrowser(liveId)
          : nextLiked
            ? await likeArticleBrowser(liveId)
            : await unlikeArticleBrowser(liveId);
        const counts = readEngagementCounts(result);
        setLiked(nextLiked);
        onEngagementChange?.({
          likedByMe: nextLiked,
          likeCount: counts.likeCount,
          viewCount: counts.viewCount,
        });
      } catch (error) {
        const status = getApiStatus(error);
        if (nextLiked && status === 409) {
          setLiked(true);
          onEngagementChange?.({ likedByMe: true });
          return;
        }
        if (!nextLiked && status === 404) {
          setLiked(false);
          onEngagementChange?.({ likedByMe: false });
          return;
        }
        // Upstream unlike sometimes 500s after deleting; resync from engagement.
        try {
          const engagement = isBlog
            ? await getBlogEngagementBrowser(liveId)
            : await getArticleEngagementBrowser(liveId);
          setLiked(engagement.liked_by_me);
          onEngagementChange?.({
            likedByMe: engagement.liked_by_me,
            likeCount: engagement.like_count,
            viewCount: engagement.view_count,
          });
        } catch {
          setLiked(!nextLiked);
        }
      } finally {
        pendingRef.current = false;
        setPending(false);
      }
    })();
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
      {showLike ? (
        <>
          <span className={styles.shareDivider} aria-hidden="true" />
          <div className={styles.likeGroup}>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ${styles.shareLabel}`}
            >
              {likeLabel}
            </span>
            <button
              type="button"
              className={`${styles.iconBtn} ${liked && likeReady ? styles.iconBtnLiked : ''}`}
              aria-label={
                !likeReady
                  ? 'Loading like status'
                  : liked
                    ? isBlog
                      ? 'Unlike story'
                      : 'Unlike article'
                    : isBlog
                      ? 'Like story'
                      : 'Like article'
              }
              aria-pressed={likeReady ? liked : undefined}
              aria-busy={!likeReady || pending || undefined}
              disabled={(!likeReady || pending) && Boolean(liveId)}
              onClick={handleLike}
            >
              {likeReady ? (
                liked ? (
                  <LikedIcon />
                ) : (
                  <UnlikeIcon />
                )
              ) : (
                <span className={styles.likeIconPlaceholder} aria-hidden="true" />
              )}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
