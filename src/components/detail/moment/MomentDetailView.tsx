'use client';

import { useSearchParams } from 'next/navigation';

import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import { UnlikeIcon } from '@/components/icons/CommonDetailIcons';
import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';
import { SanitizedHtml } from '@/components/ui/SanitizedHtml/SanitizedHtml';
import { formatEngagementCount } from '@/lib/mappers/article-to-admin-row';
import type { DetailPageContent } from '@/types/detail';

import { DetailBreadcrumb } from '@/components/detail/shared/DetailBreadcrumb';
import { DetailHeroMoment } from './DetailHeroMoment';
import { DetailMomentRelated } from './DetailMomentRelated';
import { useReelEngagement } from './useReelEngagement';
import styles from './detail-moment.module.css';

type MomentDetailViewProps = {
  content: DetailPageContent;
};

function formatDurationLabel(duration?: string): string | null {
  if (!duration) return null;
  const trimmed = duration.trim();
  if (/watch/i.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d+)\s*s$/i);
  if (match) return `${match[1]} Sec Watch`;
  return trimmed;
}

function formatCountLabel(value: string, unit: string): string {
  const trimmed = value.trim();
  if (new RegExp(unit, 'i').test(trimmed)) return trimmed;
  return `${trimmed} ${unit}`;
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

export function MomentDetailView({ content }: MomentDetailViewProps) {
  const tags = content.tags?.length ? content.tags : [content.tag];
  const durationLabel = formatDurationLabel(content.duration);

  const searchParams = useSearchParams();
  const fromManagement = searchParams?.get('from') === 'management';
  const isPublished =
    String(content.status ?? '').trim().toUpperCase() === 'PUBLISHED';
  const engagement = useReelEngagement({
    reelId: content.id,
    // Unpublished reels previewed from management have no public engagement.
    enabled:
      Boolean(content.enableReelEngagement) && (!fromManagement || isPublished),
    // Admin previews must not inflate view counts.
    recordView: !fromManagement,
    initialLikes: content.likes,
    initialViews: content.views,
  });

  const viewsLabel = engagement.enabled
    ? engagement.likeReady || engagement.viewCount > 0
      ? formatCountLabel(formatEngagementCount(engagement.viewCount), 'Views')
      : ''
    : content.views
      ? formatCountLabel(content.views, 'Views')
      : '';
  const likesLabel = engagement.enabled
    ? engagement.likeReady || engagement.likeCount > 0
      ? formatCountLabel(formatEngagementCount(engagement.likeCount), 'Likes')
      : ''
    : formatCountLabel(content.likes, 'Likes');

  return (
    <div className={`ux4g-container-fluid ${styles.page}`}>
      <main id="main-content" className={styles.main}>
        <div className={`ux4g-container-fluid ${styles.container}`}>
          <DetailBreadcrumb content={content} />

          <article className={styles.layout}>
            <DetailHeroMoment content={content} onPlay={engagement.recordPlayView} />

            <div className={styles.contentPanel}>
              <div className={styles.tags}>
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className={`ux4g-tag-outline-neutral ux4g-bg-neutral-elevated ${styles.tag}`}
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <h1
                className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.title}`}
              >
                {content.title}
              </h1>
              <p
                className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ux4g-text-neutral-secondary ${styles.description}`}
              >
                {content.description}
              </p>

              <div className={styles.metaRow}>
                <span className={styles.metaAuthor}>
                  {content.author}, {content.location}
                </span>
                <span className={styles.metaDivider} aria-hidden="true" />
                <span className={styles.metaItem}>
                  <CalendarIcon />
                  {content.date}
                </span>
                {durationLabel ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <ClockIcon />
                      {durationLabel}
                    </span>
                  </>
                ) : null}
                {viewsLabel ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <EyeIcon />
                      {viewsLabel}
                    </span>
                  </>
                ) : null}
                {likesLabel ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <UnlikeIcon size={16} />
                      {likesLabel}
                    </span>
                  </>
                ) : null}
              </div>

              <div className={styles.shareWrap}>
                <DetailShareBar
                  shareLabel="Share this Reel"
                  likeLabel="Like this Reel"
                  title={content.title}
                  description={content.description}
                  reelId={engagement.enabled ? content.id : undefined}
                  initialLiked={engagement.likedByMe}
                  likeReady={engagement.likeReady}
                  onEngagementChange={engagement.onEngagementChange}
                />
              </div>
              {content.bodyHtml || content.body.length > 0 ? (
                <section
                  className={`ux4g-card ${styles.about}`}
                  aria-labelledby="about-reel-heading"
                >
                  <div className={`ux4g-card-body ${styles.aboutInner}`}>
                    <h2
                      id="about-reel-heading"
                      className={`ux4g-card-title ux4g-text ux4g-fs-24 ux4g-fw-semibold ux4g-lh-28 ${styles.aboutTitle}`}
                    >
                      About This Reel
                    </h2>
                    <div className={styles.body}>
                      {content.bodyHtml ? (
                        <SanitizedHtml
                          html={content.bodyHtml}
                          className={styles.bodyHtml}
                        />
                      ) : (
                        content.body.map((paragraph, index) => (
                          <p
                            key={index}
                            className="ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ux4g-text-neutral-secondary"
                          >
                            {paragraph}
                          </p>
                        ))
                      )}
                    </div>
                  </div>
                </section>
              ) : null}
            </div>
          </article>

          <DetailMomentRelated content={content} />
        </div>
      </main>
    </div>
  );
}
