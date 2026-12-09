'use client';

import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { useApp } from '@/contexts/context';
import { useModerationDecisions } from '@/contexts/ModerationDecisionsContext';
import { MODERATION_COPY } from '@/data/moderation';
import { getArticle } from '@/lib/api/articles';
import { fetchWrittenStoryDetails } from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation';
import { MODERATION_PATHS } from '@/lib/api/moderation';
import {
  buildMyStoriesManagementHref,
  resolveMyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';
import {
  resolveArticleRouteId,
  resolveBlogRouteId,
} from '@/lib/id-crypto/route-id';
import {
  changePodcastModerationStatus,
  fetchPodcastModerationDetail,
  PODCAST_MODERATION_STATUS,
} from '@/lib/api/podcast-moderation';
import { fetchPodcastDetail } from '@/lib/api/podcasts';
import { changeReelModerationStatus } from '@/lib/api/reel-moderation';
import { fetchReel, isReelsApiConfigured } from '@/lib/api/reels';
import {
  getStoredMediaItem,
  mapStoredMediaToModerationRow,
  mapStoredMediaToReviewDetail,
  updateStoredMediaStatus,
} from '@/lib/admin/media-local-store';
import { mapArticleItemToDetailContent } from '@/lib/mappers/article-to-detail';
import {
  mapArticleToModerationRow,
  resolveArticleFeaturedId,
} from '@/lib/mappers/article-to-moderation';
import {
  mapReelItemToDetailContent,
  mapReelToModerationRow,
} from '@/lib/mappers/reel-to-moderation';
import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import type { DetailPageContent } from '@/types/detail';
import type {
  ModerationContentType,
  ModerationSubmissionRow,
} from '@/types/moderation';

import { ModerationShell } from './ModerationShell';
import styles from './moderation.module.css';

type ReviewSubmissionViewProps = {
  contentType: string;
  id: string;
};

function MetaField({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.metaField}>
      <dt className={styles.metaLabel}>{label}</dt>
      <dd className={styles.metaValue}>{value || '—'}</dd>
    </div>
  );
}

function toContentType(value: string): ModerationContentType {
  if (value === 'podcast') return 'podcast';
  if (value === 'article') return 'article';
  if (value === 'reel') return 'reel';
  if (value === 'media') return 'media';
  return 'written';
}

function statusLabel(meta: ModerationSubmissionRow | null | undefined): string {
  if (meta?.statusDisplay?.trim()) return meta.statusDisplay.trim();
  if (meta?.queue === 'approved') {
    return meta.published === false ? 'Approved (unpublished)' : 'Approved';
  }
  if (meta?.queue === 'featured') return 'Featured';
  return 'Pending';
}

function isPendingModerationStatus(
  meta: ModerationSubmissionRow | null | undefined,
  fromQueue: string | null,
): boolean {
  const display = meta?.statusDisplay?.trim().toLowerCase();
  if (display) return display === 'pending';
  // Fallback when statusDisplay is absent (blogs / podcasts).
  return (
    (meta?.queue ??
      (fromQueue === 'approved' || fromQueue === 'featured'
        ? 'approved'
        : 'pending')) === 'pending'
  );
}

function ReviewSubmissionViewInner({
  contentType,
  id,
}: ReviewSubmissionViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromQueue = searchParams.get('from');
  const fromType = searchParams.get('type');
  const isManagementPreview = fromQueue === 'management';
  const { user } = useApp();
  const { approve, disapprove } = useModerationDecisions();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [content, setContent] = useState<DetailPageContent | null>(null);
  const [meta, setMeta] = useState<ModerationSubmissionRow | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setErrorMessage('');
      setContent(null);
      setMeta(null);

      try {
        if (contentType === 'written') {
          if (!isBlogWpApiConfigured()) {
            throw new Error('WordPress blog API is not configured.');
          }
          const resolvedBlogId = resolveBlogRouteId(id);
          if (resolvedBlogId <= 0) {
            throw new Error('Blog details not found for this submission.');
          }
          const preferredQueue =
            fromQueue === 'approved'
              ? 'approved'
              : fromQueue === 'pending'
                ? 'pending'
                : undefined;
          const detail = await fetchWrittenStoryDetails(resolvedBlogId, {
            preferredQueue,
          });
          if (cancelled) return;
          if (!detail) {
            throw new Error('Blog details not found for this submission.');
          }
          setContent(detail.content);
          setMeta(detail.meta);
          return;
        }

        if (contentType === 'article') {
          const cleanId = id.split('?')[0]?.split('#')[0]?.trim() ?? '';
          const resolvedArticleId = resolveArticleRouteId(cleanId);
          const fetchKey =
            resolvedArticleId > 0 ? String(resolvedArticleId) : cleanId;
          if (!fetchKey) {
            throw new Error('Article details not found for this submission.');
          }
          const article = await getArticle(fetchKey);
          if (cancelled) return;

          // Route param may be numeric article_id when UUID `id` is absent from list API.
          const numericParam =
            resolvedArticleId > 0 ? resolvedArticleId : Number(cleanId);
          const normalized = {
            ...article,
            article_id:
              article.article_id ??
              (Number.isFinite(numericParam) && numericParam > 0
                ? Math.trunc(numericParam)
                : resolveArticleFeaturedId(article) ?? undefined),
          };

          const detail = mapArticleItemToDetailContent(normalized);
          if (!detail) {
            throw new Error('Article details not found for this submission.');
          }

          // Always use live article_status — never fake "Approved" from ?from=featured.
          const queueOverride =
            fromQueue === 'approved'
              ? 'approved'
              : fromQueue === 'pending'
                ? 'pending'
                : undefined;
          const metaRow = mapArticleToModerationRow(normalized, queueOverride);

          setContent(detail);
          setMeta(metaRow);
          return;
        }

        if (contentType === 'podcast') {
          const queueOverride =
            fromQueue === 'approved'
              ? 'approved'
              : fromQueue === 'pending'
                ? 'pending'
                : undefined;
          const adminDetail = await fetchPodcastModerationDetail(id, {
            queueOverride,
          }).catch(() => null);
          if (adminDetail) {
            if (cancelled) return;
            setContent(adminDetail.content);
            setMeta(adminDetail.meta);
            return;
          }

          const podcast = await fetchPodcastDetail(id);
          if (cancelled) return;
          if (!podcast) {
            throw new Error('Podcast details not found for this submission.');
          }
          setContent(podcast);
          setMeta({
            id: `podcast-${podcast.id}`,
            sourceId: podcast.id,
            title: podcast.title,
            contentType: 'podcast',
            typeLabel: 'Podcast',
            submittedBy: podcast.author || '—',
            userType: 'Youth',
            dateLabel: podcast.date || '—',
            queue: fromQueue === 'approved' ? 'approved' : 'pending',
            published: fromQueue === 'approved',
            statusDisplay:
              fromQueue === 'approved' ? 'Approved' : 'Pending',
            reviewHref: `/review-submission/podcast/${podcast.id}`,
          });
          return;
        }

        if (contentType === 'reel') {
          if (!isReelsApiConfigured()) {
            throw new Error('Reels API is not configured.');
          }
          const cleanId = id.split('?')[0]?.split('#')[0]?.trim() ?? '';
          if (!cleanId) {
            throw new Error('Reel details not found for this submission.');
          }
          const reel = await fetchReel(cleanId);
          if (cancelled) return;
          if (!reel) {
            throw new Error('Reel details not found for this submission.');
          }

          const queueOverride =
            fromQueue === 'approved'
              ? 'approved'
              : fromQueue === 'pending'
                ? 'pending'
                : undefined;
          const detail = mapReelItemToDetailContent(reel);
          const metaRow = mapReelToModerationRow(reel, queueOverride);
          if (!detail || !metaRow) {
            throw new Error('Reel details not found for this submission.');
          }

          setContent(detail);
          setMeta(metaRow);
          return;
        }

        if (contentType === 'media') {
          const item = getStoredMediaItem(id);
          if (!item) {
            throw new Error('Media submission not found in this browser.');
          }
          if (cancelled) return;
          const queue =
            item.status === 'Published' || item.status === 'Unpublished'
              ? 'approved'
              : 'pending';
          setContent(mapStoredMediaToReviewDetail(item));
          setMeta(mapStoredMediaToModerationRow(item, queue));
          return;
        }

        throw new Error(
          'Detail preview is not available for this content type yet.',
        );
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Failed to load submission details.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [contentType, id, fromQueue]);

  const submittedBy = meta?.submittedBy || content?.author || '—';
  const state = meta?.state && meta.state !== '—' ? meta.state : '—';
  const district =
    meta?.district && meta.district !== '—' ? meta.district : '—';
  const submissionId = meta?.sourceId || id || '—';
  const submittedOn = meta?.dateLabel || content?.date || '—';
  const typeLabel =
    meta?.typeLabel ||
    (contentType === 'written'
      ? 'Written Story'
      : contentType === 'article'
        ? 'Article'
        : contentType === 'podcast'
          ? 'Podcast'
          : contentType === 'reel'
            ? 'Reel'
            : contentType);

  /** Approve/Reject only for truly pending submissions (not My Stories preview). */
  const isPendingReview =
    !isManagementPreview && isPendingModerationStatus(meta, fromQueue);
  const moderationStatusText = statusLabel(meta);
  const statusChipClass =
    moderationStatusText === 'Approved' ||
    moderationStatusText === 'Approved (unpublished)'
      ? styles.statusChipApproved
      : moderationStatusText === 'Pending'
        ? styles.statusChipPending
        : moderationStatusText === 'Rejected'
          ? styles.statusChipRejected
          : styles.statusChipNeutral;

  const parentPath = isManagementPreview
    ? buildMyStoriesManagementHref(resolveMyStoriesTypeParam(fromType))
    : fromQueue === 'featured'
      ? MODERATION_PATHS.featured
      : fromQueue === 'approved' || meta?.queue === 'approved'
        ? MODERATION_PATHS.approved
        : MODERATION_PATHS.pending;
  const parentLabel = isManagementPreview
    ? 'My Stories'
    : parentPath === MODERATION_PATHS.featured
      ? 'Featured content'
      : parentPath === MODERATION_PATHS.approved
        ? 'Approved submissions'
        : 'Pending submissions';

  function buildReviewRow(): ModerationSubmissionRow | null {
    if (meta) return meta;
    if (!content) return null;
    const kind = toContentType(contentType);
    return {
      id: `${kind}-${content.id}`,
      sourceId: content.id,
      title: content.title,
      contentType: kind,
      typeLabel,
      submittedBy,
      userType: 'Youth',
      state,
      district,
      dateLabel: submittedOn,
      queue: 'pending',
      published: false,
      reviewHref: `/review-submission/${kind}/${content.id}`,
    };
  }

  async function handleApprove() {
    const row = buildReviewRow();
    if (!row || !isPendingReview) return;
    setBusy(true);
    setErrorMessage('');
    try {
      if (row.contentType === 'podcast') {
        await changePodcastModerationStatus({
          postId: row.sourceId,
          status: PODCAST_MODERATION_STATUS.published,
        });
      } else if (row.contentType === 'reel') {
        await changeReelModerationStatus({
          id: row.sourceId,
          status: 'PUBLISHED',
        });
      } else if (row.contentType === 'media') {
        if (!updateStoredMediaStatus(row.sourceId, 'Published')) {
          throw new Error('Media submission not found in this browser.');
        }
      } else {
        await applyWrittenModerationAction({
          row,
          action: 'approve',
          statusChangedBy:
            user?.userId != null ? String(user.userId) : undefined,
        });
      }
      approve(row);
      router.push(MODERATION_PATHS.approved);
    } catch {
      setErrorMessage('Failed to approve submission. Please try again.');
      setBusy(false);
    }
  }

  async function handleReject() {
    const row = buildReviewRow();
    if (!row || !isPendingReview) return;
    setBusy(true);
    setErrorMessage('');
    try {
      if (row.contentType === 'podcast') {
        await changePodcastModerationStatus({
          postId: row.sourceId,
          status: PODCAST_MODERATION_STATUS.rejected,
        });
      } else if (row.contentType === 'reel') {
        await changeReelModerationStatus({
          id: row.sourceId,
          status: 'REJECTED',
        });
      } else if (row.contentType === 'media') {
        if (!updateStoredMediaStatus(row.sourceId, 'Rejected')) {
          throw new Error('Media submission not found in this browser.');
        }
      } else {
        await applyWrittenModerationAction({
          row,
          action: 'reject',
          reason: 'Rejected during review',
          statusChangedBy:
            user?.userId != null ? String(user.userId) : undefined,
        });
      }
      disapprove(row);
      router.push(MODERATION_PATHS.pending);
    } catch {
      setErrorMessage('Failed to reject submission. Please try again.');
      setBusy(false);
    }
  }

  const canAct =
    isPendingReview && Boolean(meta || content) && !loading && !busy;

  return (
    <ModerationShell withPageBg>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <ReturnNavLink href={parentPath}>{parentLabel}</ReturnNavLink>
        <span aria-hidden="true">/</span>
        <span>{isPendingReview ? 'Review Submission' : 'View Submission'}</span>
      </nav>

      <header className={`${styles.header} ${styles.reviewHeader}`}>
        <h1 className={styles.title}>
          {isPendingReview
            ? MODERATION_COPY.review.title
            : 'View Submission'}
        </h1>
        <p className={styles.subtitle}>
          {isPendingReview
            ? MODERATION_COPY.review.subtitle
            : 'This submission is already moderated. Preview the published details below.'}
        </p>
      </header>

      <section
        className={styles.storyDetailsCard}
        aria-labelledby="story-details-heading"
      >
        <div className={styles.storyDetailsHeader}>
          <h2 id="story-details-heading" className={styles.storyDetailsTitle}>
            Story Details
          </h2>
          <p className={styles.storyDetailsSubtitle}>
            Basic information required to create the story.
          </p>
        </div>

        {loading ? (
          <p className={styles.reviewFallback} role="status">
            Fetching submission details…
          </p>
        ) : (
          <>
            <dl className={styles.metaGrid}>
              <div className={styles.metaRow}>
                <MetaField label="Submitted By" value={submittedBy} />
                {contentType !== 'podcast' && contentType !== 'media' ? (
                  <>
                    <MetaField label="State" value={state} />
                    <MetaField label="District" value={district} />
                  </>
                ) : null}
              </div>
              <div className={styles.metaRow}>
                <MetaField label="Submission ID" value={submissionId} />
                <MetaField label="Submitted On" value={submittedOn} />
              </div>
            </dl>

            <div className={styles.metaDivider} />

            <div className={styles.contentTypeBlock}>
              <p className={styles.metaLabel}>Content Type</p>
              <span className={styles.contentTypeChip}>{typeLabel}</span>
            </div>

            <div className={styles.contentTypeBlock}>
              <p className={styles.metaLabel}>Moderation Status</p>
              <span className={statusChipClass}>{moderationStatusText}</span>
            </div>

            {errorMessage ? (
              <p className={styles.errorText} role="alert">
                {errorMessage}
              </p>
            ) : null}
          </>
        )}

        {isPendingReview ? (
          <div className={styles.storyDetailsActions}>
            <button
              type="button"
              className={styles.reviewReject}
              onClick={handleReject}
              disabled={!canAct}
            >
              Reject
            </button>
            <button
              type="button"
              className={styles.reviewApprove}
              onClick={handleApprove}
              disabled={!canAct}
            >
              Approve
            </button>
          </div>
        ) : (
          <div className={styles.storyDetailsActions}>
            <ReturnNavLink href={parentPath} className={styles.reviewBackLink}>
              Back to {parentLabel}
            </ReturnNavLink>
          </div>
        )}
      </section>

      <div className={styles.previewDivider} aria-hidden="true" />

      <section
        className={styles.reviewPreviewSection}
        aria-labelledby="content-preview-heading"
      >
        <header className={`${styles.header} ${styles.reviewHeader}`}>
          <h2 id="content-preview-heading" className={styles.title}>
            Content Preview
          </h2>
          <p className={styles.subtitle}>
            {isPendingReview
              ? 'Review the submitted content, verify details, and decide whether to approve, reject, or request changes before publishing.'
              : 'Read-only preview of this moderated submission.'}
          </p>
        </header>

        <div className={styles.previewCard}>
          {loading ? (
            <div className={styles.reviewFallback} role="status">
              <p>
                {contentType === 'article'
                  ? 'Loading article details…'
                  : contentType === 'podcast'
                    ? 'Loading podcast details…'
                    : contentType === 'reel'
                      ? 'Loading reel details…'
                      : contentType === 'media'
                        ? 'Loading Media details from this browser…'
                      : 'Loading submission details from WordPress…'}
              </p>
            </div>
          ) : content ? (
            <div className={styles.previewEmbed}>
              <DetailPageView content={content} embedded />
            </div>
          ) : (
            <div className={styles.reviewFallback} role="status">
              <p>
                {errorMessage ||
                  'Detail preview is not available for this content type yet.'}
              </p>
              {contentType === 'article' ? (
                <p>
                  Articles load from <code>GET /articles/:id</code>. Ensure you
                  are logged in (cookie <code>token</code>) with moderator
                  access.
                </p>
              ) : contentType === 'reel' ? (
                <p>
                  Reels load from <code>POST /fetch-reel</code>. Ensure you are
                  logged in (cookie <code>token</code>) with moderator access.
                </p>
              ) : contentType === 'media' ? (
                <p>
                  Media submissions are stored in this browser and are not
                  shared across moderators.
                </p>
              ) : (
                <p>
                  Written Stories load from{' '}
                  <code>POST /fetch-blog-details</code>, with a fallback to{' '}
                  <code>POST /fetch-blog-list</code>. Ensure you are logged in
                  (cookie <code>token</code>) with moderator access.
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </ModerationShell>
  );
}

export function ReviewSubmissionView(props: ReviewSubmissionViewProps) {
  return (
    <Suspense fallback={null}>
      <ReviewSubmissionViewInner {...props} />
    </Suspense>
  );
}
