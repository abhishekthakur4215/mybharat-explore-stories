'use client';

import Link from 'next/link';
import {
  useEffect,
  useState,
  type DragEvent,
} from 'react';

import { useApp } from '@/contexts/context';
import { useModerationDecisions } from '@/contexts/ModerationDecisionsContext';
import { MODERATION_HIDDEN_CONTENT_TYPES } from '@/data/moderation';
import {
  getFeaturedErrorMessage,
  isFeaturedApiError,
  listAllFeatured,
  removeFeaturedPlacement,
  reorderFeatured,
} from '@/lib/api/featured';
import { FEATURED_ACTIVE_LIMIT_PER_TYPE, FEATURED_DEFAULT_CATEGORY } from '@/lib/api/featured';
import { moderationContentTypeToFeatured } from '@/lib/api/featured';
import { getModerationFeaturedItems } from '@/lib/api/moderation';
import { readAuthToken } from '@/lib/auth-token';
import type { ModerationFeaturedItem } from '@/types/moderation';

import {
  ArrowDownIcon,
  ArrowUpIcon,
  DragHandleIcon,
  ModerationDisapproveIcon,
  ModerationViewIcon,
} from './ModerationIcons';
import { ModerationShell } from './ModerationShell';
import {
  RejectSubmissionPopup,
  type RejectSubmissionPayload,
} from './RejectSubmissionPopup';
import styles from './moderation.module.css';

const HIDDEN_CONTENT_TYPES = new Set<string>(MODERATION_HIDDEN_CONTENT_TYPES);

function InfoBannerIcon() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill="#0D9488" />
      <path
        d="M10 9.2V14M10 6.2h.01"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Same moderator View Submission page used for written blogs. */
function featuredItemViewHref(item: ModerationFeaturedItem): string {
  const base = item.reviewHref;
  if (!base || base === '#') return '#';
  return base.includes('?')
    ? `${base}&from=featured`
    : `${base}?from=featured`;
}

type FeaturedContentViewProps = {
  title: string;
  subtitle: string;
  items?: ModerationFeaturedItem[];
};

function sortByApiPosition(
  list: ModerationFeaturedItem[],
): ModerationFeaturedItem[] {
  return [...list].sort((a, b) => a.position - b.position);
}

function reorderById(
  list: ModerationFeaturedItem[],
  fromId: string,
  toId: string,
): ModerationFeaturedItem[] {
  if (fromId === toId) return list;
  const fromIndex = list.findIndex((item) => item.id === fromId);
  const toIndex = list.findIndex((item) => item.id === toId);
  if (fromIndex < 0 || toIndex < 0) return list;
  const copy = [...list];
  const [removed] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, removed);
  return copy;
}

function visibleFeaturedItems(
  list: ModerationFeaturedItem[],
): ModerationFeaturedItem[] {
  return sortByApiPosition(
    list.filter((item) => !HIDDEN_CONTENT_TYPES.has(item.contentType)),
  );
}

function orderedPlacementIds(list: ModerationFeaturedItem[]): number[] | null {
  const ids = list.map((item) => item.featuredRecordId);
  if (ids.some((id) => id == null || !Number.isFinite(id))) return null;
  return ids as number[];
}

export function FeaturedContentView({
  title,
  subtitle,
  items: initialItems,
}: FeaturedContentViewProps) {
  const { user } = useApp();
  const { disapprove, resolveApprovedRows } = useModerationDecisions();
  const actorUserId =
    user?.userId != null ? String(user.userId) : undefined;
  const [itemsLoading, setItemsLoading] = useState(initialItems === undefined);
  const [items, setItems] = useState(() =>
    visibleFeaturedItems(initialItems ?? []),
  );
  const [rejectItem, setRejectItem] = useState<ModerationFeaturedItem | null>(
    null,
  );
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [reorderBusy, setReorderBusy] = useState(false);

  useEffect(() => {
    if (initialItems !== undefined) return;

    let cancelled = false;
    setItemsLoading(true);

    void (async () => {
      try {
        const token = readAuthToken() || undefined;
        const loaded = await getModerationFeaturedItems({ token });
        if (cancelled) return;
        setItems(visibleFeaturedItems(loaded));
      } catch (error) {
        console.error(
          '[moderation] Featured content load failed:',
          error instanceof Error ? error.message : error,
        );
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setItemsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialItems]);

  async function persistOrder(nextOrder: ModerationFeaturedItem[]) {
    if (!actorUserId) {
      setStatusMessage(
        'Sign in is required to reorder featured content. Please refresh after signing in.',
      );
      return;
    }

    const orderedIds = orderedPlacementIds(nextOrder);
    if (!orderedIds) {
      setStatusMessage(
        'Cannot reorder: missing featured placement ids. Refresh and try again.',
      );
      return;
    }

    const previous = items;
    setItems(nextOrder);
    setReorderBusy(true);
    try {
      // Keep active homepage slots (1–3) first; remainder stay after them.
      const allInCategory = await listAllFeatured({
        category: FEATURED_DEFAULT_CATEGORY,
        include_expired: true,
      });
      const orderedSet = new Set(orderedIds);
      const remainder = allInCategory
        .map((item) => item.id)
        .filter((id) => !orderedSet.has(id));
      const reordered = await reorderFeatured({
        category: FEATURED_DEFAULT_CATEGORY,
        ordered_ids: [...orderedIds, ...remainder],
        featured_by: actorUserId,
      });
      const positionById = new Map(
        reordered.map((item) => [item.id, item.position]),
      );
      // Homepage UI only keeps slots 1–3 after reorder.
      setItems(
        sortByApiPosition(
          nextOrder
            .map((item, index) => ({
              ...item,
              position:
                item.featuredRecordId != null
                  ? (positionById.get(item.featuredRecordId) ?? index + 1)
                  : index + 1,
            }))
            .filter(
              (item) =>
                item.position >= 1 &&
                item.position <= FEATURED_ACTIVE_LIMIT_PER_TYPE,
            ),
        ),
      );
      setStatusMessage('Featured order updated.');
    } catch (error) {
      setItems(previous);
      setStatusMessage(
        isFeaturedApiError(error)
          ? getFeaturedErrorMessage(error.error_code, error.message)
          : error instanceof Error
            ? error.message
            : 'Failed to reorder featured content.',
      );
    } finally {
      setReorderBusy(false);
    }
  }

  function moveItem(id: string, direction: -1 | 1) {
    if (reorderBusy) return;
    const index = items.findIndex((item) => item.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, removed);
    void persistOrder(copy);
  }

  function handleDragStart(event: DragEvent<HTMLButtonElement>, id: string) {
    if (reorderBusy) return;
    setDragId(id);
    setOverId(id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>, id: string) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (overId !== id) setOverId(id);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, toId: string) {
    event.preventDefault();
    const fromId = event.dataTransfer.getData('text/plain') || dragId;
    setDragId(null);
    setOverId(null);
    if (!fromId || fromId === toId || reorderBusy) return;
    void persistOrder(reorderById(items, fromId, toId));
  }

  function handleDragEnd() {
    setDragId(null);
    setOverId(null);
  }

  async function handleRejectSubmit(payload: RejectSubmissionPayload) {
    if (!rejectItem || rejectSubmitting) return;
    setRejectSubmitting(true);

    try {
      const approved = resolveApprovedRows([]);
      const fullRow = approved.find((row) => row.id === rejectItem.id);
      if (fullRow) {
        disapprove(fullRow);
      }

      const placementId = rejectItem.featuredRecordId;
      const featuredType = moderationContentTypeToFeatured(
        rejectItem.contentType,
      );
      if (
        placementId != null &&
        featuredType &&
        rejectItem.contentId != null
      ) {
        try {
          await removeFeaturedPlacement(
            {
              id: placementId,
              content_type: featuredType,
              content_id: rejectItem.contentId,
              category: FEATURED_DEFAULT_CATEGORY,
            },
            { featuredBy: actorUserId },
          );
        } catch (error) {
          setStatusMessage(
            isFeaturedApiError(error)
              ? getFeaturedErrorMessage(error.error_code, error.message)
              : error instanceof Error
                ? error.message
                : 'Failed to remove featured placement.',
          );
          setRejectItem(null);
          return;
        }
      }

      setItems((prev) =>
        sortByApiPosition(prev.filter((item) => item.id !== rejectItem.id)),
      );
      setStatusMessage(
        `“${rejectItem.title}” removed from featured (${payload.reason}).`,
      );
      setRejectItem(null);
    } finally {
      setRejectSubmitting(false);
    }
  }

  return (
    <ModerationShell title={title} subtitle={subtitle}>
      <div className={styles.visuallyHidden} role="status" aria-live="polite">
        {statusMessage}
      </div>

      <section className={styles.panel} aria-label="Featured content">
        <div className={styles.queueSection}>
        <div
          className={`ux4g-card ux4g-bg-neutral-elevated ux4g-table-responsive ${styles.tablePanel}`}
        >
        <div className={styles.featuredList}>
          <div className={`${styles.featuredRow} ${styles.featuredHead}`}>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.featuredTitleCell} ${styles.thLabel}`}
            >
              Content Title
            </span>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
            >
              Submitted By
            </span>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
            >
              User Type
            </span>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
            >
              State
            </span>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
            >
              District
            </span>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
            >
              Approved on
            </span>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel} ${styles.featuredStickyPosition}`}
            >
              Position
            </span>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel} ${styles.featuredStickyActions}`}
            >
              Actions
            </span>
          </div>

          {itemsLoading ? (
            <p
              className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
              role="status"
              aria-live="polite"
            >
              Loading featured content...
            </p>
          ) : items.length === 0 ? (
            <p
              className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
            >
              No featured items yet.
            </p>
          ) : (
            items.map((item, index) => (
              <div
                key={item.id}
                className={`${styles.featuredRow} ${
                  dragId === item.id ? styles.featuredRowDragging : ''
                } ${
                  overId === item.id && dragId && dragId !== item.id
                    ? styles.featuredRowDropTarget
                    : ''
                }`}
                onDragOver={(event) => handleDragOver(event, item.id)}
                onDrop={(event) => handleDrop(event, item.id)}
                onDragLeave={() => {
                  if (overId === item.id) setOverId(null);
                }}
              >
                <div className={styles.featuredTitleCell}>
                  <button
                    type="button"
                    className={styles.dragHandle}
                    draggable={!reorderBusy}
                    aria-label={`Drag to reorder ${item.title}`}
                    title="Drag to reorder"
                    onDragStart={(event) => handleDragStart(event, item.id)}
                    onDragEnd={handleDragEnd}
                  >
                    <DragHandleIcon />
                  </button>
                  <span
                    className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.storyTitle}`}
                    title={item.title}
                  >
                    {item.title}
                  </span>
                </div>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.featuredCell}`}
                  title={item.submittedBy}
                >
                  {item.submittedBy}
                </span>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.featuredCell}`}
                  title={item.userType}
                >
                  {item.userType ?? '—'}
                </span>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.featuredCell}`}
                  title={item.state}
                >
                  {item.state ?? '—'}
                </span>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.featuredCell}`}
                  title={item.district}
                >
                  {item.district ?? '—'}
                </span>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.featuredDateCell}`}
                >
                  {item.dateLabel ?? '—'}
                </span>
                <div
                  className={`${styles.positionControls} ${styles.featuredStickyPosition}`}
                >
                  <button
                    type="button"
                    className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn}`}
                    aria-label={`Move ${item.title} up`}
                    onClick={() => moveItem(item.id, -1)}
                    disabled={reorderBusy || index === 0}
                  >
                    <ArrowUpIcon />
                  </button>
                  <button
                    type="button"
                    className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn}`}
                    aria-label={`Move ${item.title} down`}
                    onClick={() => moveItem(item.id, 1)}
                    disabled={reorderBusy || index >= items.length - 1}
                  >
                    <ArrowDownIcon />
                  </button>
                </div>
                <div
                  className={`${styles.actions} ${styles.featuredStickyActions}`}
                >
                  <Link
                    href={featuredItemViewHref(item)}
                    prefetch={false}
                    className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn}`}
                    aria-label={`View ${item.title}`}
                  >
                    <ModerationViewIcon />
                  </Link>
                  <button
                    type="button"
                    className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn} ${styles.iconBtnDisapprove}`}
                    aria-label={`Reject ${item.title}`}
                    onClick={() => setRejectItem(item)}
                  >
                    <ModerationDisapproveIcon />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div
          className={styles.featuredInfoBanner}
          role="status"
          aria-live="polite"
        >
          <span className={styles.featuredInfoIcon} aria-hidden="true">
            <InfoBannerIcon />
          </span>
          <p className={styles.featuredInfoText}>
            <strong className={styles.featuredInfoLabel}>Info</strong>
            {` You can feature up to ${FEATURED_ACTIVE_LIMIT_PER_TYPE} items on the homepage (positions 1–3). Choosing an occupied position replaces that slot.`}
          </p>
        </div>
        </div>
        </div>
      </section>

      <RejectSubmissionPopup
        open={Boolean(rejectItem)}
        onClose={() => {
          if (!rejectSubmitting) setRejectItem(null);
        }}
        onSubmit={(payload) => {
          void handleRejectSubmit(payload);
        }}
        submitting={rejectSubmitting}
      />
    </ModerationShell>
  );
}
