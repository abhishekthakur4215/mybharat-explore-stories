'use client';

import Image from '@/components/ui/AppImage';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import {
  UnlikeIcon,
  StoriesTypeIcon,
} from '@/components/icons/CommonDetailIcons';
import { DetailBreadcrumb } from '@/components/detail/shared/DetailBreadcrumb';
import {
  DetailShareBar,
  type DetailShareEngagementChange,
} from '@/components/detail/shared/DetailShareBar';
import { SUCCESS_STORIES_HOME_HREF } from '@/constants/constants';
import {
  getArticleEngagementBrowser,
  recordArticleViewBrowser,
} from '@/lib/api/articles-engagement-client';
import {
  getBlogEngagementBrowser,
  recordBlogViewBrowser,
} from '@/lib/api/blog-engagement-client';
import { listFocusHashFromHref } from '@/lib/id-crypto/storyListFocus';
import { formatEngagementCount } from '@/lib/mappers/article-to-admin-row';
import { resolveAuthorBioForDisplay } from '@/lib/mappers/author-bio-display';
import { SanitizedHtml } from '@/components/ui/SanitizedHtml/SanitizedHtml';
import {
  coalesceDetailBodyBlocks,
  filterEmptyDetailBodyBlocks,
  isMeaningfulDetailHtml,
} from '@/lib/mappers/blog-to-detail';
import '@/components/ui/RichBubbleEditor/RichBubbleEditor.css';
import type { DetailBodyBlock, DetailPageContent } from '@/types/detail';

import { DetailHeroImage } from './DetailHeroImage';
import styles from './detail-story.module.css';

type StoryDetailViewProps = {
  content: DetailPageContent;
  /** Hide landing chrome when embedded in moderation review. */
  embedded?: boolean;
};

function StoryDetailBackLink() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const from = searchParams.get('from');

  if (from === 'management') return null;

  const hash = listFocusHashFromHref(pathname ?? '');
  return (
    <Link
      href={`${SUCCESS_STORIES_HOME_HREF}${hash ?? ''}`}
      prefetch={false}
      replace
      className={styles.backLink}
    >
      ← Go Back
    </Link>
  );
}

function formatCountLabel(value: string, unit: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed === '—') return '';
  if (new RegExp(unit, 'i').test(trimmed)) return trimmed;
  return `${trimmed} ${unit}`;
}

function articleViewStorageKey(articleId: string): string {
  return `article-viewed:${articleId}`;
}

function blogViewStorageKey(blogId: string): string {
  return `blog-viewed-v3:${blogId}`;
}

type StoredViewRecord = {
  recorded: boolean;
  viewCount?: number;
};

function readStoredViewRecord(key: string): StoredViewRecord | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    if (raw === '1') return { recorded: true };
    const parsed = JSON.parse(raw) as StoredViewRecord;
    return parsed && typeof parsed === 'object' ? parsed : { recorded: true };
  } catch {
    return null;
  }
}

function writeStoredViewRecord(key: string, viewCount?: number) {
  try {
    window.sessionStorage.setItem(
      key,
      JSON.stringify({
        recorded: true,
        ...(typeof viewCount === 'number' ? { viewCount } : {}),
      }),
    );
  } catch {
    // ignore quota / privacy mode
  }
}

/** Best-effort parse of formatted engagement strings ("15", "1.5K") back to a number. */
function parseEngagementDisplay(value: string | undefined): number {
  if (!value) return 0;
  const trimmed = value.trim();
  if (!trimmed || trimmed === '—') return 0;
  const lower = trimmed.toLowerCase().replace(/,/g, '');
  const match = lower.match(/^([\d.]+)\s*([km])?/);
  if (!match) return 0;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return 0;
  if (match[2] === 'k') return Math.round(base * 1000);
  if (match[2] === 'm') return Math.round(base * 1_000_000);
  return Math.max(0, Math.trunc(base));
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M8 4.5V8l2.5 2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <path
        d="M1 8s3-5.5 7-5.5 7 5.5 7 5.5-3 5.5-7 5.5-7-5.5-7-5.5z"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function AuthorAvatar({
  src,
  author,
}: {
  src?: string;
  author: string;
}) {
  const [failed, setFailed] = useState(!src);

  if (failed || !src) {
    return (
      <div
        className={`ux4g-avatar ux4g-avatar-l ${styles.authorAvatarFallback}`}
        aria-hidden="true"
      >
        {author.charAt(0).toUpperCase() || '?'}
      </div>
    );
  }

  return (
    <div className={`ux4g-avatar ux4g-avatar-l ${styles.authorAvatar}`}>
      <Image
        src={src}
        alt={author}
        fill
        sizes="48px"
        className={styles.authorAvatarImage}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function BodyBlockImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const trimmed = src.trim();
  const [failed, setFailed] = useState(false);

  if (!trimmed || failed) {
    return null;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={trimmed}
      alt={alt}
      className={styles.bodyImage}
      onError={() => setFailed(true)}
      loading="lazy"
    />
  );
}

export function StoryDetailView({
  content,
  embedded = false,
}: StoryDetailViewProps) {
  const tags = content.tags?.length
    ? content.tags
    : content.tag
      ? [content.tag]
      : [];

  const searchParams = useSearchParams();
  const fromManagement = searchParams?.get('from') === 'management';
  const isPublished =
    content.status === 1 ||
    content.status === '1' ||
    String(content.status ?? '').toLowerCase() === 'published';
  const hideEngagement = fromManagement && !isPublished;

  const [likeCount, setLikeCount] = useState(() =>
    parseEngagementDisplay(content.likes),
  );
  const [viewCount, setViewCount] = useState(() =>
    parseEngagementDisplay(content.views),
  );
  const [likedByMe, setLikedByMe] = useState(Boolean(content.likedByMe));
  const articleEngagementOn = !hideEngagement && Boolean(content.enableArticleEngagement);
  const blogEngagementOn = !hideEngagement && Boolean(content.enableBlogEngagement);
  const liveEngagementOn = articleEngagementOn || blogEngagementOn;
  /** Avoid flashing Unlike before engagement confirms liked_by_me. */
  const [likeIconReady, setLikeIconReady] = useState(
    () => Boolean(embedded) || !liveEngagementOn || Boolean(content.likedByMe),
  );
  /** engagementId whose view we already recorded this page load (survives
   *  StrictMode remounts so dev double-invoke does not count +2). */
  const viewRecordedForIdRef = useRef<string | null>(null);
  const userEngagedRef = useRef(false);
  const engagementId = articleEngagementOn
    ? content.engagementArticleId?.trim() || content.id
    : blogEngagementOn
      ? content.engagementBlogId?.trim() || content.id
      : '';

  useLayoutEffect(() => {
    if (!blogEngagementOn || !engagementId) return;
    const storedViews = readStoredViewRecord(
      blogViewStorageKey(engagementId),
    )?.viewCount;
    if (typeof storedViews === 'number' && storedViews > 0) {
      setViewCount(storedViews);
    }
  }, [blogEngagementOn, engagementId]);

  useEffect(() => {
    const parsedViews = parseEngagementDisplay(content.views);
    const storedViews =
      blogEngagementOn && engagementId
        ? readStoredViewRecord(blogViewStorageKey(engagementId))?.viewCount
        : undefined;
    setLikeCount(parseEngagementDisplay(content.likes));
    setViewCount(Math.max(parsedViews, storedViews ?? 0));
    setLikedByMe(Boolean(content.likedByMe));
    setLikeIconReady(
      Boolean(embedded) || !liveEngagementOn || Boolean(content.likedByMe),
    );
    // Do not reset the view-recorded guard here: this effect re-runs on
    // StrictMode remounts, and clearing it would let the second dev pass
    // record a duplicate (+2) view. The guard is keyed by engagementId in the
    // record-view effect, so navigating to a different story still records.
    userEngagedRef.current = false;
  }, [content.id]);

  useEffect(() => {
    if (!liveEngagementOn || !engagementId || embedded) {
      setLikeIconReady(true);
      return;
    }
    if (typeof window === 'undefined') return;

    let cancelled = false;
    const storageKey = articleEngagementOn
      ? articleViewStorageKey(engagementId)
      : blogViewStorageKey(engagementId);

    void (async () => {
      const stored = readStoredViewRecord(storageKey);
      let recordedViewCount = stored?.viewCount;
      // Guard by engagementId so a StrictMode remount (dev double-invoke) for
      // the same story does not record a duplicate (+2) view. A full page
      // refresh is a fresh page load, so the ref starts null and records once.
      const alreadyRecorded = viewRecordedForIdRef.current === engagementId;

      if (!alreadyRecorded && !fromManagement) {
        viewRecordedForIdRef.current = engagementId;
        try {
          const record = articleEngagementOn
            ? await recordArticleViewBrowser(engagementId)
            : await recordBlogViewBrowser(engagementId);
          if (cancelled) return;
          if (typeof record.view_count === 'number') {
            recordedViewCount = Math.max(0, Math.trunc(record.view_count));
          }
          writeStoredViewRecord(storageKey, recordedViewCount);
        } catch {
          viewRecordedForIdRef.current = null;
        }
      }

      try {
        const engagement = articleEngagementOn
          ? await getArticleEngagementBrowser(engagementId)
          : await getBlogEngagementBrowser(engagementId);
        if (cancelled || userEngagedRef.current) return;
        setLikeCount(engagement.like_count);
        setLikedByMe(engagement.liked_by_me);
        const nextViews = Math.max(
          engagement.view_count,
          recordedViewCount ?? 0,
        );
        setViewCount(nextViews);
        if (nextViews > 0) writeStoredViewRecord(storageKey, nextViews);
        setLikeIconReady(true);
      } catch {
        if (!cancelled && typeof recordedViewCount === 'number') {
          setViewCount(recordedViewCount);
        }
        if (!cancelled) setLikeIconReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [articleEngagementOn, liveEngagementOn, engagementId, embedded]);

  const handleEngagementChange = (next: DetailShareEngagementChange) => {
    userEngagedRef.current = true;
    setLikeIconReady(true);
    setLikedByMe(next.likedByMe);
    setLikeCount((prev) => {
      const optimistic = next.likedByMe ? prev + 1 : Math.max(0, prev - 1);
      if (typeof next.likeCount !== 'number') return optimistic;
      const serverCount = Math.max(0, Math.trunc(next.likeCount));
      // The like/unlike API sometimes returns a default `0` when it omits the
      // real count. Ignore an implausible `0` on unlike and keep the optimistic
      // value so the count decrements instead of collapsing to zero.
      if (!next.likedByMe && serverCount === 0 && optimistic > 0) {
        return optimistic;
      }
      return serverCount;
    });
    // A like/unlike action must never reduce or zero-out the view count.
    // The like API can return view_count: 0, so only accept a higher value.
    if (typeof next.viewCount === 'number') {
      const incomingViews = Math.max(0, Math.trunc(next.viewCount));
      setViewCount((prev) => Math.max(prev, incomingViews));
    }
  };

  const likesLabel =
    liveEngagementOn && !likeIconReady && likeCount === 0
      ? ''
      : liveEngagementOn || likeCount > 0
        ? formatCountLabel(formatEngagementCount(likeCount), 'Likes')
        : content.likes
          ? formatCountLabel(content.likes, 'Likes')
          : '';
  const viewsLabel =
    liveEngagementOn && !likeIconReady && viewCount === 0
      ? ''
      : liveEngagementOn || viewCount > 0
        ? formatCountLabel(formatEngagementCount(viewCount), 'Views')
        : content.views
          ? formatCountLabel(content.views, 'Views')
          : '';
  const authorName = content.author?.trim() || 'MY Bharat';
  const authorLocation = content.location?.trim() || '';
  const bodyFingerprint = (content.body ?? [])
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  const authorBioText =
    resolveAuthorBioForDisplay(content.authorBio, bodyFingerprint) ?? '';
  const hasAuthorSection = Boolean(authorBioText);

  const bodyBlocks: DetailBodyBlock[] = filterEmptyDetailBodyBlocks(
    coalesceDetailBodyBlocks(
      content.bodyBlocks?.length
        ? content.bodyBlocks
        : (content.body ?? []).map((text) => ({
            type: 'paragraph' as const,
            text,
          })),
    ),
  );
  const isBlogDetail = Boolean(content.enableBlogEngagement);
  const showDescription =
    !isBlogDetail && isMeaningfulDetailHtml(content.description ?? '');
  const showAboutSection = bodyBlocks.length > 0;

  return (
    <div className={embedded ? `ux4g-container-fluid ${styles.page} ${styles.pageEmbedded}` : `ux4g-container-fluid ${styles.page}`}>
      <div className={embedded ? styles.mainEmbedded : styles.main}>
        <div className={embedded ? styles.containerEmbedded : `ux4g-container-fluid ${styles.container}`}>
          {embedded ? null : (
            <>
              <Suspense fallback={null}>
                <StoryDetailBackLink />
              </Suspense>
              <DetailBreadcrumb content={content} />
            </>
          )}

          <article>
            <header className={styles.header}>
              <div className={styles.tags}>
                <span className={`${styles.tag} ${styles.typeTag}`}>
                  <StoriesTypeIcon size={16} />
                  {content.typeLabel?.trim() || 'Written Story'}
                </span>
                {tags.map((tag) => (
                  <span key={tag} className={styles.tag}>
                    {tag}
                  </span>
                ))}
              </div>

              <h1
                className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.title}`}
              >
                {content.title}
              </h1>
              {showDescription ? (
                <p
                  className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.description}`}
                >
                  {content.description}
                </p>
              ) : null}

              <div className={styles.metaRow}>
                <span className={styles.metaAuthor}>
                  {authorName}
                  {authorLocation ? `, ${authorLocation}` : ''}
                </span>
                {content.date ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <CalendarIcon />
                      {content.date}
                    </span>
                  </>
                ) : null}
                {content.readTime ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <ClockIcon />
                      {content.readTime}
                    </span>
                  </>
                ) : null}
                {!embedded && !hideEngagement && viewsLabel ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <EyeIcon />
                      {viewsLabel}
                    </span>
                  </>
                ) : null}
                {!embedded && !hideEngagement && likesLabel ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <UnlikeIcon size={16} />
                      {likesLabel}
                    </span>
                  </>
                ) : null}
              </div>

              {embedded ? null : (
                <div className={styles.shareWrap}>
                  <DetailShareBar
                    shareLabel="Share this Story"
                    likeLabel="Like this Story"
                    title={content.title}
                    description={content.description}
                    showLike={!fromManagement}
                    articleId={
                      articleEngagementOn && engagementId
                        ? engagementId
                        : undefined
                    }
                    blogId={
                      blogEngagementOn && engagementId
                        ? engagementId
                        : undefined
                    }
                    initialLiked={likedByMe}
                    likeReady={likeIconReady}
                    onEngagementChange={
                      liveEngagementOn ? handleEngagementChange : undefined
                    }
                  />
                </div>
              )}
            </header>

            {content.imageSrc.trim() ? (
              <DetailHeroImage
                src={content.imageSrc}
                alt={content.imageAlt}
                fit={embedded ? 'contain' : 'cover'}
              />
            ) : null}

            {showAboutSection ? (
              <section
                className={`ux4g-card ${styles.articleBody}`}
                aria-labelledby="story-body-heading"
              >
                <div className={`ux4g-card-body ${styles.articleBodyInner}`}>
                  <h2
                    id="story-body-heading"
                    className={`ux4g-card-title ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.articleBodyTitle}`}
                  >
                    {content.summaryTitle ?? 'About This Story'}
                  </h2>
                  <div
                    className={`${styles.body} rich-bubble-prose`}
                    data-story-body="true"
                  >
                    {bodyBlocks.map((block, index) =>
                      block.type === 'image' ? (
                        block.src.trim() ? (
                          <figure
                            key={`image-${index}`}
                            className={styles.bodyImageFigure}
                          >
                            <div className={styles.bodyImageWrap}>
                              <BodyBlockImage
                                src={block.src}
                                alt={block.alt || content.title}
                              />
                            </div>
                          </figure>
                        ) : null
                      ) : (
                        <SanitizedHtml
                          key={`text-${index}`}
                          html={block.text}
                          className={styles.bodyHtml}
                        />
                      ),
                    )}
                  </div>
                </div>
              </section>
            ) : null}

            {hasAuthorSection ? (
              <aside
                className={`ux4g-card ${styles.authorBio}`}
                aria-label="Author"
              >
                <div className={`ux4g-card-body ${styles.authorBioInner}`}>
                  <AuthorAvatar
                    src={content.authorImageSrc}
                    author={authorName}
                  />
                  {authorBioText ? (
                    <div className={styles.authorBioCopy}>
                      <SanitizedHtml
                        html={authorBioText}
                        className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ux4g-text-neutral-secondary ${styles.authorBioText}`}
                      />
                    </div>
                  ) : null}
                </div>
              </aside>
            ) : null}
          </article>
        </div>
      </div>
    </div>
  );
}
