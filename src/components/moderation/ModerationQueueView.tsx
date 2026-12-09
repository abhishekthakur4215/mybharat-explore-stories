'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useApp } from '@/contexts/context';
import { useModerationDecisions } from '@/contexts/ModerationDecisionsContext';
import { EMPTY_MODERATION_FILTERS, MODERATION_QUEUE_TABS } from '@/data/moderation';
import { fetchArticleModerationRows } from '@/lib/api/articles';
import { isArticlesApiConfigured } from '@/lib/api/articles';
import {
  fetchWrittenModerationRows,
  type WrittenModerationQueue,
} from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation';
import {
  listAllFeatured,
  syncFeaturedPlacementFromSettings,
  toFeaturedDateString,
} from '@/lib/api/featured';
import type { FeaturedContent } from '@/types/featured';
import {
  changePodcastModerationStatus,
  fetchPodcastModerationPage,
  PODCAST_MODERATION_STATUS,
} from '@/lib/api/podcast-moderation';
import { isPodcastApiConfigured } from '@/lib/api/podcast-config';
import {
  changeReelModerationStatus,
  fetchReelModerationPage,
} from '@/lib/api/reel-moderation';
import { isReelsApiConfigured } from '@/lib/api/reels';
import {
  listStoredMediaItems,
  mapStoredMediaToModerationRow,
  updateStoredMediaStatus,
} from '@/lib/admin/media-local-store';
import {
  countModerationFilterSelections,
  matchesModerationFilters,
  matchesModerationTab,
} from '@/lib/filters/apply-moderation-filters';
import {
  toPodcastModerationListFilters,
  toWrittenModerationFilters,
} from '@/lib/filters/moderation-to-api';
import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import {
  EMPTY_PUBLISHING_SETTINGS,
  readPublishingSettingsMap,
  writePublishingSettingsMap,
  type PublishingSettings,
} from '@/lib/moderation/publishing-settings';
import {
  fetchCombinedModerationKpi,
  formatModerationWeekDelta,
} from '@/lib/moderation/moderation-kpi';
import type {
  ModerationFiltersState,
  ModerationStatCard,
  ModerationSubmissionRow,
  ModerationTabId,
} from '@/types/moderation';

import { ModerationFiltersPopup } from './ModerationFiltersPopup';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ModerationApproveIcon,
  ModerationChevronIcon,
  ModerationDisapproveIcon,
  ModerationFilterIcon,
  ModerationStarFilledIcon,
  ModerationStarIcon,
  ModerationViewIcon,
} from './ModerationIcons';
import { ModerationShell } from './ModerationShell';
import { ModerationStats } from './ModerationStats';
import { PublishingSettingsPopup } from './PublishingSettingsPopup';
import {
  RejectSubmissionPopup,
  type RejectSubmissionPayload,
} from './RejectSubmissionPopup';
import { Toast } from '@/components/ui/Toast/Toast';
import { SOMETHING_WENT_WRONG } from '@/constants/constants';
import styles from './moderation.module.css';

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

type QueueMode = 'pending' | 'approved';

type ModerationQueueViewProps = {
  mode: QueueMode;
  title: string;
  subtitle: string;
  stats: ModerationStatCard[];
};

type Ux4gCheckboxProps = {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  'aria-label'?: string;
};

function Ux4gCheckbox({
  checked,
  onChange,
  disabled,
  'aria-label': ariaLabel,
}: Ux4gCheckboxProps) {
  return (
    <label className={`ux4g-checkbox ${styles.tableCheckbox}`}>
      <input
        type="checkbox"
        className="ux4g-checkbox-input"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-label={ariaLabel}
      />
      <span className="ux4g-checkbox-control">
        <span className="ux4g-checkmark" />
      </span>
    </label>
  );
}

function getVisiblePages(
  current: number,
  total: number,
): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, 6, 'ellipsis', total];
  }
  if (current >= total - 3) {
    return [
      1,
      'ellipsis',
      total - 5,
      total - 4,
      total - 3,
      total - 2,
      total - 1,
      total,
    ];
  }
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

export function ModerationQueueView({
  mode,
  title,
  subtitle,
  stats,
}: ModerationQueueViewProps) {
  const { user } = useApp();
  const { approve, disapprove } = useModerationDecisions();
  const [tab, setTab] = useState<ModerationTabId>('article');
  const [filters, setFilters] = useState<ModerationFiltersState>(
    EMPTY_MODERATION_FILTERS,
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Podcasts and browser-local Media have no filterable state/district labels.
  const showLocationColumns = tab !== 'podcast' && tab !== 'media';
  const activeFilters = useMemo(
    () =>
      showLocationColumns
        ? filters
        : { ...filters, states: [], districts: [] },
    [filters, showLocationColumns],
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [publishedMap, setPublishedMap] = useState<Record<string, boolean>>({});
  const [settingsMap, setSettingsMap] = useState<
    Record<string, PublishingSettings>
  >({});
  const [publishRow, setPublishRow] = useState<ModerationSubmissionRow | null>(
    null,
  );
  const [rejectRow, setRejectRow] = useState<ModerationSubmissionRow | null>(
    null,
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [statusMessage, setStatusMessage] = useState('');
  const [toast, setToast] = useState<{
    message: string;
    type?: 'success' | 'error' | 'warning' | 'info';
  } | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ModerationSubmissionRow[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  /** `null` = not loaded yet (show skeleton, never flash a fake 0). */
  const [pendingTotal, setPendingTotal] = useState<number | null>(null);
  const [approvedTotal, setApprovedTotal] = useState<number | null>(null);
  const [rejectedTotal, setRejectedTotal] = useState<number | null>(null);
  const [pendingWeekTotal, setPendingWeekTotal] = useState<number | null>(null);
  const [approvedWeekTotal, setApprovedWeekTotal] = useState<number | null>(
    null,
  );
  const [rejectedWeekTotal, setRejectedWeekTotal] = useState<number | null>(
    null,
  );
  /** Cache featured placements so page changes do not re-hit fetch-featured with per_page 100. */
  const featuredPlacementsRef = useRef<FeaturedContent[] | null>(null);

  const writtenQueue: WrittenModerationQueue =
    mode === 'pending' ? 'pending' : 'approved';

  const apiFilters = useMemo(
    () => toWrittenModerationFilters(filters, mode),
    [filters, mode],
  );

  const loadStats = useCallback(async () => {
    if (
      mode !== 'pending' ||
      (!isBlogWpApiConfigured() &&
        !isArticlesApiConfigured() &&
        !isPodcastApiConfigured())
    ) {
      return;
    }

    try {
      const kpi = await fetchCombinedModerationKpi();
      setPendingTotal(kpi.pending);
      setApprovedTotal(kpi.approved);
      setRejectedTotal(kpi.rejected);
      setPendingWeekTotal(kpi.this_week.pending);
      setApprovedWeekTotal(kpi.this_week.approved);
      setRejectedWeekTotal(kpi.this_week.rejected);
    } catch {
      // First load failed → settle at real zeros. Refresh keep previous values.
      setPendingTotal((prev) => prev ?? 0);
      setApprovedTotal((prev) => prev ?? 0);
      setRejectedTotal((prev) => prev ?? 0);
      setPendingWeekTotal((prev) => prev ?? 0);
      setApprovedWeekTotal((prev) => prev ?? 0);
      setRejectedWeekTotal((prev) => prev ?? 0);
    }
  }, [mode]);

  const loadTable = useCallback(async () => {
    if (tab === 'media') {
      setLoading(true);
      setStatusMessage('');
      const queue = mode === 'pending' ? 'pending' : 'approved';
      const mediaRows = listStoredMediaItems()
        .filter((item) =>
          queue === 'pending'
            ? item.status === 'Pending'
            : item.status === 'Published' || item.status === 'Unpublished',
        )
        .map((item) => mapStoredMediaToModerationRow(item, queue))
        .filter((row) => matchesModerationFilters(row, activeFilters));
      const start = (currentPage - 1) * pageSize;
      setRows(mediaRows.slice(start, start + pageSize));
      setTotalItems(mediaRows.length);
      setLoading(false);
      return;
    }

    if (tab === 'podcast') {
      setLoading(true);
      setStatusMessage('');
      try {
        const authPage = await fetchPodcastModerationPage(writtenQueue, {
          page: currentPage,
          pageSize,
          filters: toPodcastModerationListFilters(filters),
        });
        setRows(authPage.rows);
        setTotalItems(authPage.total);
      } catch {
        setRows([]);
        setTotalItems(0);
        setStatusMessage(SOMETHING_WENT_WRONG);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (tab === 'reels') {
      if (!isReelsApiConfigured()) {
        setStatusMessage(
          'Reels API is not configured. Cannot load reel submissions.',
        );
        setRows([]);
        setTotalItems(0);
        setLoading(false);
        return;
      }

      setLoading(true);
      setStatusMessage('');
      try {
        const reelQueue = writtenQueue === 'approved' ? 'approved' : 'pending';
        const reelPage = await fetchReelModerationPage(reelQueue, {
          page: currentPage,
          pageSize,
        });
        setRows(reelPage.rows);
        setTotalItems(reelPage.total);
      } catch {
        setRows([]);
        setTotalItems(0);
        setStatusMessage(SOMETHING_WENT_WRONG);
      } finally {
        setLoading(false);
      }
      return;
    }

    const blogConfigured = isBlogWpApiConfigured();
    const articlesConfigured = isArticlesApiConfigured();

    if (tab === 'article') {
      if (!articlesConfigured) {
        setStatusMessage(
          'Articles API is not configured. Cannot load the article submissions list.',
        );
        setRows([]);
        setTotalItems(0);
        setLoading(false);
        return;
      }

      setLoading(true);
      setStatusMessage('');

      try {
        const articleQueue =
          writtenQueue === 'approved' ? 'approved' : 'pending';
        const articleResult = await fetchArticleModerationRows({
          queue: articleQueue,
          page: currentPage,
          pageSize,
          title: apiFilters.title,
          category: apiFilters.category,
          authorName: apiFilters.userName,
          mbpId: apiFilters.mbpId,
          dateFrom: apiFilters.dateFrom,
          dateTo: apiFilters.dateTo,
          states: apiFilters.states,
          districts: apiFilters.districts,
        });

        setRows(articleResult.rows);
        setTotalItems(articleResult.total);
      } catch {
        setRows([]);
        setTotalItems(0);
        setStatusMessage(SOMETHING_WENT_WRONG);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (tab === 'written') {
      if (!blogConfigured) {
        setStatusMessage(
          'Blog moderation API is not configured. Cannot load written story submissions.',
        );
        setRows([]);
        setTotalItems(0);
        setLoading(false);
        return;
      }

      setLoading(true);
      setStatusMessage('');

      try {
        const blogResult = await fetchWrittenModerationRows({
          queue: writtenQueue,
          filters: apiFilters,
          page: currentPage,
          pageSize,
        });
        setRows(blogResult.rows);
        setTotalItems(blogResult.total);
      } catch {
        setRows([]);
        setTotalItems(0);
        setStatusMessage(SOMETHING_WENT_WRONG);
      } finally {
        setLoading(false);
      }
      return;
    }
  }, [
    writtenQueue,
    apiFilters,
    filters,
    activeFilters,
    currentPage,
    pageSize,
    tab,
    mode,
  ]);

  const reloadQueues = useCallback(async () => {
    await Promise.all([loadStats(), loadTable()]);
  }, [loadStats, loadTable]);

  useEffect(() => {
    void loadTable();
  }, [loadTable]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    const pages = Math.max(1, Math.ceil(totalItems / pageSize) || 1);
    if (currentPage > pages) {
      setCurrentPage(pages);
    }
  }, [totalItems, pageSize, currentPage]);

  useEffect(() => {
    const stored = readPublishingSettingsMap();
    setSettingsMap(stored);
    setPublishedMap(
      Object.fromEntries(
        rows.map((row) => [
          row.id,
          stored[row.id]?.publishStory ?? row.published ?? false,
        ]),
      ),
    );
  }, [rows]);

  useEffect(() => {
    if (mode !== 'approved') {
      featuredPlacementsRef.current = null;
      return;
    }
    if (rows.length === 0) return;
    let cancelled = false;

    async function mergeFeaturedFromApi() {
      try {
        if (!featuredPlacementsRef.current) {
          featuredPlacementsRef.current = await listAllFeatured({
            featured: true,
            include_expired: false,
            to_date: toFeaturedDateString(),
          });
        }
        if (cancelled) return;

        const placements = featuredPlacementsRef.current;
        const next = { ...readPublishingSettingsMap() };
        for (const row of rows) {
          const contentId = Number(row.sourceId);
          const expectedType =
            row.contentType === 'written'
              ? 'blog'
              : row.contentType === 'article'
                ? 'article'
                : row.contentType === 'podcast'
                  ? 'podcast'
                  : row.contentType === 'reel'
                    ? 'reel'
                    : null;
          if (!expectedType) continue;

          if (!Number.isFinite(contentId) || contentId <= 0) {
            if (next[row.id]?.featuredStory) {
              next[row.id] = {
                ...(next[row.id] ?? EMPTY_PUBLISHING_SETTINGS),
                featuredStory: false,
                featuredPosition: '',
              };
            }
            continue;
          }

          const match = placements.find(
            (item) =>
              item.content_type === expectedType &&
              item.content_id === contentId,
          );
          if (!match) {
            if (next[row.id]?.featuredStory) {
              next[row.id] = {
                ...(next[row.id] ?? EMPTY_PUBLISHING_SETTINGS),
                featuredStory: false,
                featuredPosition: '',
              };
            }
            continue;
          }
          const from = new Date(match.from_date);
          const to = new Date(match.to_date);
          const visibleDays =
            Number.isFinite(from.getTime()) && Number.isFinite(to.getTime())
              ? Math.max(
                  1,
                  Math.round(
                    (to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000),
                  ),
                )
              : (next[row.id]?.visibleDays ?? 30);
          next[row.id] = {
            ...(next[row.id] ?? EMPTY_PUBLISHING_SETTINGS),
            publishStory:
              next[row.id]?.publishStory ?? Boolean(row.published),
            featuredStory: true,
            featuredPosition: String(match.position),
            visibleDays,
          };
        }
        writePublishingSettingsMap(next);
        setSettingsMap(next);
      } catch {
        // Featured API may be offline in local/dev — keep local settings.
      }
    }

    void mergeFeaturedFromApi();
    return () => {
      cancelled = true;
    };
  }, [mode, rows]);

  const filteredRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          matchesModerationTab(row, tab) &&
          matchesModerationFilters(row, activeFilters),
      ),
    [rows, tab, activeFilters],
  );

  const statsLoading =
    mode === 'pending' &&
    (pendingTotal === null ||
      approvedTotal === null ||
      rejectedTotal === null);

  const liveStats = useMemo(
    () =>
      stats.map((card) => {
        if (card.id === 'pending') {
          return {
            ...card,
            value: pendingTotal === null ? card.value : String(pendingTotal),
            weekDelta:
              pendingWeekTotal === null
                ? card.weekDelta
                : formatModerationWeekDelta(pendingWeekTotal),
          };
        }
        if (card.id === 'approved') {
          return {
            ...card,
            value: approvedTotal === null ? card.value : String(approvedTotal),
            weekDelta:
              approvedWeekTotal === null
                ? card.weekDelta
                : formatModerationWeekDelta(approvedWeekTotal),
          };
        }
        if (card.id === 'rejected') {
          return {
            ...card,
            value: rejectedTotal === null ? card.value : String(rejectedTotal),
            weekDelta:
              rejectedWeekTotal === null
                ? card.weekDelta
                : formatModerationWeekDelta(rejectedWeekTotal),
          };
        }
        return card;
      }),
    [
      stats,
      pendingTotal,
      approvedTotal,
      rejectedTotal,
      pendingWeekTotal,
      approvedWeekTotal,
      rejectedWeekTotal,
    ],
  );

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageRows = filteredRows;
  const visiblePages = getVisiblePages(safePage, totalPages);
  const filterCount = countModerationFilterSelections(activeFilters);
  const tableColumnCount =
    (mode === 'approved' ? 11 : 8) - (showLocationColumns ? 0 : 2);

  const allVisibleSelected =
    pageRows.length > 0 && pageRows.every((row) => selectedIds.has(row.id));

  function toggleAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        pageRows.forEach((row) => next.delete(row.id));
      } else {
        pageRows.forEach((row) => next.add(row.id));
      }
      return next;
    });
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleApprove(row: ModerationSubmissionRow) {
    setActionBusyId(row.id);
    try {
      if (row.contentType === 'media') {
        if (!updateStoredMediaStatus(row.sourceId, 'Published')) {
          throw new Error('Media submission not found in local storage.');
        }
      } else if (row.contentType === 'podcast') {
        await changePodcastModerationStatus({
          postId: row.sourceId,
          status: PODCAST_MODERATION_STATUS.published,
        });
      } else if (row.contentType === 'reel') {
        await changeReelModerationStatus({
          id: row.sourceId,
          status: 'PUBLISHED',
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
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(row.id);
        return next;
      });
      const msg = `“${row.title}” approved and moved to Approved submissions.`;
      setStatusMessage(msg);
      setToast({ message: msg, type: 'success' });
      void reloadQueues();
    } catch {
      const errMsg = 'Failed to approve submission. Please try again.';
      setStatusMessage(errMsg);
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setActionBusyId(null);
    }
  }

  function handleDisapprove(row: ModerationSubmissionRow) {
    setRejectRow(row);
  }

  async function handleRejectSubmit(payload: RejectSubmissionPayload) {
    if (!rejectRow || actionBusyId) return;
    setActionBusyId(rejectRow.id);
    try {
      if (rejectRow.contentType === 'media') {
        if (!updateStoredMediaStatus(rejectRow.sourceId, 'Rejected')) {
          throw new Error('Media submission not found in local storage.');
        }
      } else if (rejectRow.contentType === 'podcast') {
        await changePodcastModerationStatus({
          postId: rejectRow.sourceId,
          status: PODCAST_MODERATION_STATUS.rejected,
        });
      } else if (rejectRow.contentType === 'reel') {
        await changeReelModerationStatus({
          id: rejectRow.sourceId,
          status: 'REJECTED',
        });
      } else {
        await applyWrittenModerationAction({
          row: rejectRow,
          action: 'reject',
          reason: payload.reason,
          description: payload.description,
          statusChangedBy:
            user?.userId != null ? String(user.userId) : undefined,
        });
      }
      disapprove(rejectRow);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(rejectRow.id);
        return next;
      });
      const msg = `“${rejectRow.title}” rejected successfully.`;
      setStatusMessage(msg);
      setToast({ message: msg, type: 'success' });
      setRejectRow(null);
      void reloadQueues();
    } catch {
      const errMsg = 'Failed to reject submission. Please try again.';
      setStatusMessage(errMsg);
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleTogglePublished(row: ModerationSubmissionRow) {
    if (actionBusyId) return;
    if (settingsMap[row.id]?.featuredStory) return;

    const nextPublished = !(publishedMap[row.id] ?? Boolean(row.published));
    setPublishedMap((prev) => ({
      ...prev,
      [row.id]: nextPublished,
    }));
    setActionBusyId(row.id);

    try {
      if (row.contentType === 'media') {
        if (
          !updateStoredMediaStatus(
            row.sourceId,
            nextPublished ? 'Published' : 'Unpublished',
          )
        ) {
          throw new Error('Media submission not found in local storage.');
        }
        setRows((prev) =>
          prev.map((item) =>
            item.id === row.id
              ? {
                  ...item,
                  published: nextPublished,
                  statusDisplay: nextPublished ? 'Approved' : 'Unpublished',
                }
              : item,
          ),
        );
        const msg = nextPublished
          ? `“${row.title}” published.`
          : `“${row.title}” unpublished.`;
        setStatusMessage(msg);
        setToast({ message: msg, type: 'success' });
      } else if (row.contentType === 'podcast') {
        // Prefer encoded/slug id from row.id; sourceId is numeric for featured APIs.
        const podcastPostId = row.id.startsWith('podcast-')
          ? row.id.slice('podcast-'.length)
          : row.sourceId;
        await changePodcastModerationStatus({
          postId: podcastPostId,
          status: nextPublished
            ? PODCAST_MODERATION_STATUS.published
            : PODCAST_MODERATION_STATUS.unpublished,
        });
        setRows((prev) =>
          prev.map((item) =>
            item.id === row.id
              ? {
                  ...item,
                  published: nextPublished,
                  statusDisplay: nextPublished ? 'Approved' : 'Unpublished',
                }
              : item,
          ),
        );
        const msg = nextPublished
          ? `“${row.title}” published.`
          : `“${row.title}” unpublished.`;
        setStatusMessage(msg);
        setToast({ message: msg, type: 'success' });
      } else if (row.contentType === 'reel') {
        await changeReelModerationStatus({
          id: row.sourceId,
          status: nextPublished ? 'PUBLISHED' : 'UNPUBLISHED',
        });
        setRows((prev) =>
          prev.map((item) =>
            item.id === row.id
              ? {
                  ...item,
                  published: nextPublished,
                  statusDisplay: nextPublished ? 'Approved' : 'Unpublished',
                }
              : item,
          ),
        );
        const msg = nextPublished
          ? `“${row.title}” published.`
          : `“${row.title}” unpublished.`;
        setStatusMessage(msg);
        setToast({ message: msg, type: 'success' });
      } else {
        const result = await applyWrittenModerationAction({
          row,
          action: nextPublished ? 'publish' : 'unpublish',
          statusChangedBy:
            user?.userId != null ? String(user.userId) : undefined,
        });
        const msg = nextPublished
          ? `“${row.title}” published.`
          : `“${row.title}” unpublished.`;
        setStatusMessage(msg);
        if (result.usedApi) {
          setToast({ message: msg, type: 'success' });
        }
      }
    } catch {
      setPublishedMap((prev) => ({
        ...prev,
        [row.id]: !nextPublished,
      }));
      const errMsg = nextPublished
        ? 'Failed to publish. Please try again.'
        : 'Failed to unpublish. Please try again.';
      setStatusMessage(errMsg);
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setActionBusyId(null);
    }
  }

  function rowIsPublished(row: ModerationSubmissionRow): boolean {
    return publishedMap[row.id] ?? Boolean(row.published);
  }

  async function handleSavePublishingSettings(
    row: ModerationSubmissionRow,
    settings: PublishingSettings,
  ) {
    const publishStory =
      publishedMap[row.id] ?? Boolean(row.published);
    const settingsToSave: PublishingSettings = {
      ...settings,
      publishStory,
    };
    const result = await syncFeaturedPlacementFromSettings(
      row,
      settingsToSave,
      {
        actorUserId:
          user?.userId != null ? String(user.userId) : undefined,
      },
    );
    featuredPlacementsRef.current = null;
    const nextMap = {
      ...settingsMap,
      [row.id]: settingsToSave,
    };
    setSettingsMap(nextMap);
    writePublishingSettingsMap(nextMap);
    setPublishRow(null);
    setStatusMessage(result.message);
  }

  return (
    <ModerationShell title={title} subtitle={subtitle}>
      <div className={styles.visuallyHidden} role="status" aria-live="polite">
        {statusMessage}
      </div>

      {mode === 'pending' ? (
        <ModerationStats cards={liveStats} loading={statsLoading} />
      ) : null}

      <section className={styles.panel} aria-label={`${title} table`}>
        <div className={styles.queueSection}>
          <div className={styles.toolbar}>
            <div className={styles.tabsScroll}>
              <div className={styles.tabs} role="tablist" aria-label="Content type">
                {MODERATION_QUEUE_TABS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    className={`ux4g-text ux4g-fs-16 ux4g-lh-24 ${styles.tab} ${
                      tab === item.id ? styles.tabActive : ''
                    }`}
                    onClick={() => {
                      setTab(item.id);
                      setCurrentPage(1);
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.filterBtn}`}
              onClick={() => setFiltersOpen(true)}
            >
              <ModerationFilterIcon className={styles.filterBtnIcon} />
              <span>Filters</span>
              {filterCount > 0 ? (
                <span className={styles.filterBadge}>{filterCount}</span>
              ) : null}
            </button>
          </div>

          <div
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.tablePanel}`}
          >
            <div className={styles.tableViewport}>
              {loading && rows.length > 0 ? (
                <div
                  className={styles.tableLoadingOverlay}
                  role="status"
                  aria-live="polite"
                >
                  <span
                    className={styles.tableLoadingSpinner}
                    aria-hidden="true"
                  />
                  <span
                    className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.tableLoadingText}`}
                  >
                    Updating…
                  </span>
                </div>
              ) : null}
              <div
                className={`ux4g-table-responsive ${styles.tableScroll} ${
                  loading && rows.length > 0 ? styles.tableScrollLoading : ''
                }`}
                aria-busy={(loading && rows.length > 0) || undefined}
              >
              <table
                className={`ux4g-table ${styles.table} ${
                  mode === 'approved' ? styles.tableApproved : ''
                } ${showLocationColumns ? '' : styles.tableNoLocation}`}
              >
                <caption className={styles.visuallyHidden}>{title}</caption>
                <colgroup>
                  <col className={styles.colTitle} />
                  <col className={styles.colType} />
                  <col className={styles.colSubmittedBy} />
                  <col className={styles.colUserType} />
                  {showLocationColumns ? (
                    <>
                      <col className={styles.colState} />
                      <col className={styles.colDistrict} />
                    </>
                  ) : null}
                  {mode === 'approved' ? (
                    <>
                      <col className={styles.colDate} />
                      <col className={styles.colViews} />
                      <col className={styles.colLikes} />
                      <col className={styles.colPublished} />
                    </>
                  ) : (
                    <col className={styles.colDate} />
                  )}
                  <col className={styles.colActions} />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">
                      <div className={styles.titleCell}>
                        <span
                          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                        >
                          Content Title
                        </span>
                      </div>
                    </th>
                    <th scope="col">
                      <span
                        className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                      >
                        Type
                      </span>
                    </th>
                    <th scope="col">
                      <span
                        className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                      >
                        Submitted By
                      </span>
                    </th>
                    <th scope="col">
                      <span
                        className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                      >
                        User Type
                      </span>
                    </th>
                    {showLocationColumns ? (
                      <>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            State
                          </span>
                        </th>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            District
                          </span>
                        </th>
                      </>
                    ) : null}
                    {mode === 'approved' ? (
                      <>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            Approved on
                          </span>
                        </th>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            Views
                          </span>
                        </th>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            Likes
                          </span>
                        </th>
                        <th scope="col" className={styles.colPublished}>
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            Published
                          </span>
                        </th>
                      </>
                    ) : (
                      <th scope="col">
                        <span
                          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                        >
                          Submitted
                        </span>
                      </th>
                    )}
                    <th scope="col" className={styles.colActions}>
                      <span
                        className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                      >
                        Actions
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={tableColumnCount}
                        className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                      >
                        {loading
                          ? tab === 'podcast'
                            ? 'Loading Podcasts of Young India…'
                            : tab === 'media'
                              ? 'Loading Media submissions…'
                            : tab === 'article'
                              ? 'Loading article submissions…'
                              : tab === 'reels'
                                ? 'Loading reel submissions…'
                                : 'Loading written story submissions…'
                          : statusMessage
                            ? statusMessage
                            : tab === 'podcast'
                              ? mode === 'pending'
                                ? 'No pending podcasts in the moderation queue.'
                                : 'No approved podcasts are available.'
                              : tab === 'article'
                                ? mode === 'pending'
                                  ? filterCount > 0
                                    ? 'No pending articles match the selected filters.'
                                    : 'No pending articles in the moderation queue.'
                                  : filterCount > 0
                                    ? 'No approved articles match the selected filters.'
                                    : 'No approved articles are available.'
                                : tab === 'media'
                                  ? mode === 'pending'
                                    ? filterCount > 0
                                      ? 'No pending Media submissions match the selected filters.'
                                      : 'No pending Media submissions in this browser.'
                                    : filterCount > 0
                                      ? 'No approved Media submissions match the selected filters.'
                                      : 'No approved Media submissions in this browser.'
                                : tab === 'reels'
                                  ? mode === 'pending'
                                    ? filterCount > 0
                                      ? 'No pending reels match the selected filters.'
                                      : 'No pending reels in the moderation queue.'
                                    : filterCount > 0
                                      ? 'No approved reels match the selected filters.'
                                      : 'No approved reels are available.'
                                  : filterCount > 0
                                    ? 'No written story submissions match the selected filters.'
                                    : 'No written story submissions are available.'}
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <div className={styles.titleCell}>
                            <span
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.storyTitle}`}
                              title={row.title}
                            >
                              {row.title}
                            </span>
                          </div>
                        </td>
                        <td
                          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.cellTruncate}`}
                        >
                          {row.typeLabel === 'Reel' ? 'Reels' : row.typeLabel}
                        </td>
                        <td
                          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.cellTruncate}`}
                        >
                          {row.submittedBy}
                        </td>
                        <td
                          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.cellTruncate}`}
                        >
                          {row.userType}
                        </td>
                        {showLocationColumns ? (
                          <>
                            <td
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.cellTruncate}`}
                            >
                              {row.state}
                            </td>
                            <td
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.cellTruncate}`}
                              title={row.district}
                            >
                              {row.district}
                            </td>
                          </>
                        ) : null}
                        {mode === 'approved' ? (
                          <>
                            <td
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.dateCell}`}
                            >
                              {row.dateLabel}
                            </td>
                            <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                              {row.views ?? '—'}
                            </td>
                            <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                              {row.likes ?? '—'}
                            </td>
                            <td className={styles.colPublished}>
                              <button
                                type="button"
                                className={`${styles.publishToggle} ${
                                  (publishedMap[row.id] ??
                                  Boolean(row.published))
                                    ? styles.publishToggleOn
                                    : ''
                                }`}
                                aria-pressed={
                                  publishedMap[row.id] ??
                                  Boolean(row.published)
                                }
                                aria-label={`Toggle published for ${row.title}`}
                                title={
                                  settingsMap[row.id]?.featuredStory
                                    ? 'Unpublish is disabled while this story is featured'
                                    : undefined
                                }
                                disabled={
                                  actionBusyId === row.id ||
                                  Boolean(settingsMap[row.id]?.featuredStory)
                                }
                                onClick={() => {
                                  void handleTogglePublished(row);
                                }}
                              >
                                <span className={styles.publishKnob} />
                              </button>
                            </td>
                          </>
                        ) : (
                          <td
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.dateCell}`}
                          >
                            {row.dateLabel}
                          </td>
                        )}
                        <td className={styles.colActions}>
                          <div className={styles.actions}>
                            <Link
                              href={`${row.reviewHref}?from=${mode}`}
                              prefetch={false}
                              className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn}`}
                              aria-label={`Review ${row.title}`}
                            >
                              <ModerationViewIcon />
                            </Link>
                            {mode === 'pending' ? (
                              <>
                                <button
                                  type="button"
                                  className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn} ${styles.iconBtnApprove}`}
                                  aria-label={`Approve ${row.title}`}
                                  onClick={() => handleApprove(row)}
                                  disabled={actionBusyId === row.id}
                                >
                                  <ModerationApproveIcon />
                                </button>
                                <button
                                  type="button"
                                  className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn} ${styles.iconBtnDisapprove}`}
                                  aria-label={`Disapprove ${row.title}`}
                                  onClick={() => handleDisapprove(row)}
                                  disabled={actionBusyId === row.id}
                                >
                                  <ModerationDisapproveIcon />
                                </button>
                              </>
                            )                             : tab !== 'podcast' && tab !== 'media' ? (
                              <button
                                type="button"
                                className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn} ${
                                  settingsMap[row.id]?.featuredStory
                                    ? styles.iconBtnStarActive
                                    : ''
                                }`}
                                aria-label={`Featured settings for ${row.title}`}
                                title={
                                  !rowIsPublished(row) &&
                                  !settingsMap[row.id]?.featuredStory
                                    ? 'Publish this story before featuring it'
                                    : undefined
                                }
                                disabled={
                                  actionBusyId === row.id ||
                                  (!rowIsPublished(row) &&
                                    !settingsMap[row.id]?.featuredStory)
                                }
                                onClick={() => setPublishRow(row)}
                              >
                                {settingsMap[row.id]?.featuredStory ? (
                                  <ModerationStarFilledIcon />
                                ) : (
                                  <ModerationStarIcon />
                                )}
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </div>
            </div>

            {pageRows.length > 0 ? (
            <nav
              className={`ux4g-pagination-wrapper ${styles.paginationWrapper}`}
              aria-label="Submissions pagination"
            >
              <div className={styles.paginationInner}>
                <div className={`ux4g-pagination ${styles.paginationControls}`}>
                  <button
                    type="button"
                    className="ux4g-page-nav"
                    disabled={safePage <= 1}
                    onClick={() =>
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }
                    aria-label="Previous page"
                  >
                    <ChevronLeftIcon />
                  </button>
                  {visiblePages.map((page, index) =>
                    page === 'ellipsis' ? (
                      <span
                        key={`ellipsis-${index}`}
                        className={`ux4g-page-number-more ${styles.pageEllipsis}`}
                        aria-hidden="true"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={page}
                        type="button"
                        className={`ux4g-page-number ${
                          page === safePage ? 'active' : ''
                        }`}
                        onClick={() => setCurrentPage(page)}
                        aria-label={`Page ${page}`}
                        aria-current={page === safePage ? 'page' : undefined}
                      >
                        {page}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    className="ux4g-page-nav"
                    disabled={safePage >= totalPages}
                    onClick={() =>
                      setCurrentPage((page) => Math.min(totalPages, page + 1))
                    }
                    aria-label="Next page"
                  >
                    <ChevronRightIcon />
                  </button>
                </div>
                <div className={`ux4g-page-size ${styles.paginationMeta}`}>
                  <span className="ux4g-text ux4g-fs-12 ux4g-lh-16">
                    Showing
                  </span>
                  <div className="ux4g-page-size-select-wrapper has-value">
                    <label
                      className={styles.visuallyHidden}
                      htmlFor="mod-page-size"
                    >
                      Rows per page
                    </label>
                    <select
                      id="mod-page-size"
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
                        setCurrentPage(1);
                      }}
                    >
                      {PAGE_SIZE_OPTIONS.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                    <ModerationChevronIcon
                      className={styles.pageSizeChevron}
                    />
                  </div>
                  <span className="ux4g-text ux4g-fs-12 ux4g-lh-16">
                    of {totalItems.toLocaleString('en-IN')} item
                    {totalItems === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
            </nav>
            ) : null}
          </div>
        </div>
      </section>

      <ModerationFiltersPopup
        open={filtersOpen}
        appliedFilters={filters}
        hideLocationFilters={!showLocationColumns}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setCurrentPage(1);
        }}
      />

      <PublishingSettingsPopup
        open={Boolean(publishRow)}
        row={publishRow}
        isPublished={publishRow ? rowIsPublished(publishRow) : false}
        initialSettings={
          publishRow
            ? (settingsMap[publishRow.id] ?? {
                ...EMPTY_PUBLISHING_SETTINGS,
                publishStory: rowIsPublished(publishRow),
              })
            : EMPTY_PUBLISHING_SETTINGS
        }
        onClose={() => setPublishRow(null)}
        onSave={handleSavePublishingSettings}
      />

      <RejectSubmissionPopup
        open={Boolean(rejectRow)}
        onClose={() => {
          if (!actionBusyId) setRejectRow(null);
        }}
        onSubmit={handleRejectSubmit}
        submitting={Boolean(rejectRow && actionBusyId === rejectRow.id)}
      />

      {toast ? (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      ) : null}
    </ModerationShell>
  );
}
