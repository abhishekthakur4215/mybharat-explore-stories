'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { useApp } from '@/contexts/context';
import { useModerationDecisions } from '@/contexts/ModerationDecisionsContext';
import { MODERATION_COPY } from '@/data/moderation';
import { getArticle } from '@/lib/api/articles';
import { fetchWrittenStoryDetails } from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation-config';
import { MODERATION_PATHS } from '@/lib/api/moderation-config';
import {
  changePodcastModerationStatus,
  fetchPodcastModerationDetail,
} from '@/lib/api/podcast-moderation';
import { getPodcastDetailContent } from '@/lib/api/podcasts';
import { mapArticleToModerationRow } from '@/lib/mappers/article-to-moderation';
import {
  htmlToBodyBlocks,
  htmlToParagraphs,
} from '@/lib/mappers/blog-to-detail';
import { formatBlogDate, stripHtml, truncateText } from '@/lib/mappers/blog-to-story';
import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import { firstNonEmpty } from '@/lib/strings';
import type { DetailPageContent } from '@/types/detail';
import type {
  ModerationContentType,
  ModerationQueue,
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

function statusLabel(queue: ModerationQueue | undefined, published?: boolean) {
  if (queue === 'approved') {
    return published === false ? 'Approved (unpublished)' : 'Approved';
  }
  if (queue === 'featured') return 'Featured';
  return 'Pending review';
}

function ReviewSubmissionViewInner({
  contentType,
  id,
}: ReviewSubmissionViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromQueue = searchParams.get('from');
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
          const preferredQueue =
            fromQueue === 'approved'
              ? 'approved'
              : fromQueue === 'pending'
                ? 'pending'
                : undefined;
          const detail = await fetchWrittenStoryDetails(id, {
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
          const article = await getArticle(id);
          if (cancelled) return;
          const title = firstNonEmpty(article.title, article.article_title);
          if (!title) {
            throw new Error('Article details not found for this submission.');
          }
          const html = firstNonEmpty(
            article.content,
            article.article_summary,
            article.summary,
          );
          const bodyBlocks = htmlToBodyBlocks(html);
          const paragraphs =
            bodyBlocks.length > 0
              ? bodyBlocks
                  .filter(
                    (
                      block,
                    ): block is Extract<
                      (typeof bodyBlocks)[number],
                      { type: 'paragraph' }
                    > => block.type === 'paragraph',
                  )
                  .map((block) => block.text)
              : htmlToParagraphs(html);
          const summaryText = stripHtml(
            firstNonEmpty(article.summary, article.article_summary),
          );
          const intro = paragraphs[0] || summaryText || title;
          const dateRaw = firstNonEmpty(
            article.posted_date,
            article.publishedAt,
            article.createdAt,
          );
          const author = firstNonEmpty(
            article.authorName,
            article.author_name,
            'MY Bharat',
          );
          const location = firstNonEmpty(
            article.author_district,
            article.author_state,
            'India',
          );
          const tag = firstNonEmpty(
            article.category,
            article.category_name,
            'Story',
          );
          const queueOverride =
            fromQueue === 'approved'
              ? 'approved'
              : fromQueue === 'pending'
                ? 'pending'
                : undefined;
          const metaRow = mapArticleToModerationRow(article, queueOverride);

          setContent({
            id: String(article.id),
            type: 'story',
            tag,
            tags: article.tags?.length ? article.tags : [tag],
            title,
            description: truncateText(intro, 200),
            body: paragraphs.length > 0 ? paragraphs : [intro],
            bodyBlocks:
              bodyBlocks.length > 0
                ? bodyBlocks
                : [{ type: 'paragraph', text: intro }],
            author,
            location,
            date: dateRaw ? formatBlogDate(dateRaw) : '—',
            likes: '',
            imageSrc: '',
            imageAlt: title,
            heroMediaType: 'image',
            relatedIds: [],
          } satisfies DetailPageContent);
          setMeta(metaRow);
          return;
        }

        if (contentType === 'podcast') {
          const adminDetail = await fetchPodcastModerationDetail(id).catch(
            () => null,
          );
          if (adminDetail) {
            if (cancelled) return;
            setContent(adminDetail.content);
            setMeta(adminDetail.meta);
            return;
          }

          const podcast = await getPodcastDetailContent(id);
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
            submittedBy: podcast.author || 'MY Bharat Podcast',
            userType: 'Youth',
            state: podcast.location || '—',
            district: '—',
            dateLabel: podcast.date || '—',
            queue: fromQueue === 'approved' ? 'approved' : 'pending',
            published: fromQueue === 'approved',
            reviewHref: `/review-submission/podcast/${podcast.id}`,
          });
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
  const state = meta?.state || '—';
  const district = meta?.district || '—';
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
          : contentType);

  /** Approve/Reject only for pending — never for already approved stories. */
  const isPendingReview =
    (meta?.queue ?? (fromQueue === 'approved' ? 'approved' : 'pending')) ===
    'pending';

  const parentPath =
    fromQueue === 'approved' || meta?.queue === 'approved'
      ? MODERATION_PATHS.approved
      : MODERATION_PATHS.pending;
  const parentLabel =
    parentPath === MODERATION_PATHS.approved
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
          status: 'active',
        });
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
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Approve failed. Please try again.',
      );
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
          status: 'draft',
        });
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
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Reject failed. Please try again.',
      );
      setBusy(false);
    }
  }

  const canAct =
    isPendingReview && Boolean(meta || content) && !loading && !busy;

  return (
    <ModerationShell withPageBg>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href={parentPath}>{parentLabel}</Link>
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

        <dl className={styles.metaGrid}>
          <div className={styles.metaRow}>
            <MetaField label="Submitted By" value={submittedBy} />
            <MetaField label="State" value={state} />
            <MetaField label="District" value={district} />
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
          <span
            className={
              isPendingReview
                ? styles.statusChipPending
                : styles.statusChipApproved
            }
          >
            {statusLabel(meta?.queue, meta?.published)}
          </span>
        </div>

        {errorMessage ? (
          <p className={styles.errorText} role="alert">
            {errorMessage}
          </p>
        ) : null}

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
            <Link href={parentPath} className={styles.reviewBackLink}>
              Back to {parentLabel}
            </Link>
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
              <p>Loading submission details from WordPress…</p>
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
              <p>
                Written Stories load from{' '}
                <code>POST /fetch-blog-details</code>, with a fallback to{' '}
                <code>POST /fetch-blog-list</code>. Ensure you are logged in
                (cookie <code>token</code>) with moderator access.
              </p>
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
