'use client';

import Link from 'next/link';
import {
  useEffect,
  useMemo,
  useState,
  type DragEvent,
} from 'react';

import { withAppBasePath } from '@/constants/constants';
import { useApp } from '@/contexts/context';
import { useModerationDecisions } from '@/contexts/ModerationDecisionsContext';
import {
  MODERATION_HIDDEN_CONTENT_TYPES,
  MODERATION_TABS,
} from '@/data/moderation';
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
import { matchesModerationTab } from '@/lib/filters/apply-moderation-filters';
import type {
  ModerationFeaturedItem,
  ModerationSubmissionRow,
  ModerationTabId,
} from '@/types/moderation';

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

const INFO_ICON_SRC = withAppBasePath('/images/moderation/info-icon.svg');

function featuredLimitLabelForTab(tab: ModerationTabId): string {
  if (tab === 'all') return 'items per content type';
  const label = MODERATION_TABS.find((item) => item.id === tab)?.label;
  return label ?? 'items';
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

function toFilterRow(item: ModerationFeaturedItem): ModerationSubmissionRow {
  return {
    id: item.id,
    sourceId: item.contentId != null ? String(item.contentId) : item.id,
    title: item.title,
    contentType: item.contentType,
    typeLabel: item.typeLabel,
    submittedBy: item.submittedBy,
    userType: item.userType ?? 'Youth',
    state: item.state ?? '—',
    district: item.district ?? '—',
    dateLabel: item.dateLabel ?? '—',
    dateIso: item.dateIso,
    queue: 'featured',
    reviewHref: item.reviewHref,
  };
}

function withPositions(
  list: ModerationFeaturedItem[],
): ModerationFeaturedItem[] {
  return list.map((item, index) => ({ ...item, position: index + 1 }));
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
  return withPositions(copy);
}

function orderedPlacementIds(list: ModerationFeaturedItem[]): number[] | null {
  const ids = list.map((item) => item.featuredRecordId);
  if (ids.some((id) => id == null || !Number.isFinite(id))) return null;
  return ids as number[];
}

export function FeaturedContentView({
  title,
  subtitle,
  items: initialItems = [],
}: FeaturedContentViewProps) {
  const { user } = useApp();
  const { disapprove, resolveApprovedRows } = useModerationDecisions();
  const actorUserId =
    user?.userId != null ? String(user.userId) : undefined;
  const [tab, setTab] = useState<ModerationTabId>('all');
  const [itemsLoading, setItemsLoading] = useState(initialItems.length === 0);
  const [items, setItems] = useState(() =>
    withPositions(
      initialItems.filter(
        (item) => !HIDDEN_CONTENT_TYPES.has(item.contentType),
      ),
    ),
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
    setItems(
      withPositions(
        initialItems.filter(
          (item) => !HIDDEN_CONTENT_TYPES.has(item.contentType),
        ),
      ),
    );
  }, [initialItems]);

  useEffect(() => {
    if (initialItems.length > 0) return;

    let cancelled = false;
    setItemsLoading(true);

    void (async () => {
      try {
        const token = readAuthToken() || undefined;
        const loaded = await getModerationFeaturedItems({ token });
        if (cancelled) return;
        setItems(
          withPositions(
            loaded.filter(
              (item) => !HIDDEN_CONTENT_TYPES.has(item.contentType),
            ),
          ),
        );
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
  }, [initialItems.length]);

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (HIDDEN_CONTENT_TYPES.has(item.contentType)) return false;
      return matchesModerationTab(toFilterRow(item), tab);
    });
  }, [items, tab]);

  async function persistOrder(next: ModerationFeaturedItem[]) {
    const orderedIds = orderedPlacementIds(next);
    if (!orderedIds) {
      setStatusMessage(
        'Cannot reorder: missing featured placement ids. Refresh and try again.',
      );
      return;
    }

    if (!actorUserId) {
      setStatusMessage(
        'Sign in is required to reorder featured content. Please refresh after signing in.',
      );
      return;
    }

    const previous = items;
    setItems(next);
    setReorderBusy(true);
    try {
      // API requires every placement id in the category (no missing/extra).
      const allInCategory = await listAllFeatured({
        category: FEATURED_DEFAULT_CATEGORY,
        include_expired: true,
      });
      const orderedSet = new Set(orderedIds);
      const remainder = allInCategory
        .map((item) => item.id)
        .filter((id) => !orderedSet.has(id));
      await reorderFeatured({
        category: FEATURED_DEFAULT_CATEGORY,
        ordered_ids: [...orderedIds, ...remainder],
        featured_by: actorUserId,
      });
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
    void persistOrder(withPositions(copy));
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
        prev
          .filter((item) => item.id !== rejectItem.id)
          .map((item, index) => ({ ...item, position: index + 1 })),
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
          <div className={styles.toolbar}>
          <div className={styles.tabsScroll}>
            <div className={styles.tabs} role="tablist" aria-label="Content type">
              {MODERATION_TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`ux4g-text ux4g-fs-16 ux4g-lh-24 ${styles.tab} ${
                    tab === item.id ? styles.tabActive : ''
                  }`}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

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
          ) : visible.length === 0 ? (
            <p
              className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
            >
              No featured items for this content type.
            </p>
          ) : (
            visible.map((item) => (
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
                    disabled={reorderBusy || item.position <= 1}
                  >
                    <ArrowUpIcon />
                  </button>
                  <button
                    type="button"
                    className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn}`}
                    aria-label={`Move ${item.title} down`}
                    onClick={() => moveItem(item.id, 1)}
                    disabled={reorderBusy || item.position >= items.length}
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
            {/* eslint-disable-next-line @next/next/no-img-element -- Figma system-alert info glyph */}
            <img src={INFO_ICON_SRC} alt="" width={20} height={20} />
          </span>
          <p className={styles.featuredInfoText}>
            <strong className={styles.featuredInfoLabel}>Info</strong>
            {` You can only add a maximum of ${FEATURED_ACTIVE_LIMIT_PER_TYPE} ${featuredLimitLabelForTab(tab)} in the featured section`}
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
