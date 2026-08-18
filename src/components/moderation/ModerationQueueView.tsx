'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useApp } from '@/contexts/context';
import { useModerationDecisions } from '@/contexts/ModerationDecisionsContext';
import { EMPTY_MODERATION_FILTERS, MODERATION_TABS } from '@/data/moderation';
import { fetchArticleModerationRows } from '@/lib/api/articles';
import { isArticlesApiConfigured } from '@/lib/api/articles';
import {
  fetchWrittenModerationRows,
  type WrittenModerationQueue,
} from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation';
import { listAllFeatured } from '@/lib/api/featured';
import { syncFeaturedPlacementFromSettings } from '@/lib/api/featured';
import {
  changePodcastModerationStatus,
  fetchPodcastModerationRows,
} from '@/lib/api/podcast-moderation';
import { getModerationPodcastRows } from '@/lib/api/moderation';
import { dedupePodcastModerationRows } from '@/lib/mappers/podcast-to-moderation';
import {
  countModerationFilterSelections,
  matchesModerationFilters,
  matchesModerationTab,
} from '@/lib/filters/apply-moderation-filters';
import { toWrittenModerationFilters } from '@/lib/filters/moderation-to-api';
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
  const [podcastRows, setPodcastRows] = useState<ModerationSubmissionRow[]>([]);
  const [tab, setTab] = useState<ModerationTabId>('written');
  const [filters, setFilters] = useState<ModerationFiltersState>(
    EMPTY_MODERATION_FILTERS,
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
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

  const writtenQueue: WrittenModerationQueue =
    mode === 'pending' ? 'pending' : 'approved';

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const rows = await getModerationPodcastRows(writtenQueue);
        if (!cancelled) setPodcastRows(rows);
      } catch (error) {
        console.error(
          '[moderation] Public podcast rows failed:',
          error instanceof Error ? error.message : error,
        );
        if (!cancelled) setPodcastRows([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [writtenQueue]);

  const apiFilters = useMemo(
    () => toWrittenModerationFilters(filters, mode),
    [filters, mode],
  );

  const loadStats = useCallback(async () => {
    if (
      mode !== 'pending' ||
      (!isBlogWpApiConfigured() && !isArticlesApiConfigured())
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
    if (tab === 'podcast') {
      setLoading(true);
      setStatusMessage('');
      try {
        const authRows = await fetchPodcastModerationRows(writtenQueue);
        let resolvedRows = authRows;

        if (writtenQueue === 'approved') {
          // Keep older public/published podcasts + auth actives, deduped.
          resolvedRows = dedupePodcastModerationRows([
            ...authRows,
            ...podcastRows,
          ]);
        } else {
          // Pending only. Drop anything that also exists on approved/public.
          const approvedKeys = new Set(
            podcastRows.flatMap((row) =>
              [row.id, row.sourceId, row.title.trim().toLowerCase()].filter(
                Boolean,
              ) as string[],
            ),
          );
          resolvedRows = authRows.filter((row) => {
            const keys = [
              row.id,
              row.sourceId,
              row.title.trim().toLowerCase(),
            ];
            return !keys.some((key) => key && approvedKeys.has(key));
          });
        }

        setRows(resolvedRows);
        setTotalItems(resolvedRows.length);
      } catch (error) {
        const fallbackRows =
          writtenQueue === 'approved' ? podcastRows : [];
        setRows(fallbackRows);
        setTotalItems(fallbackRows.length);
        setStatusMessage(
          error instanceof Error
            ? error.message
            : 'Failed to load podcast moderation API.',
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    const blogConfigured = isBlogWpApiConfigured();
    const articlesConfigured = isArticlesApiConfigured();

    if (!blogConfigured && !articlesConfigured) {
      setStatusMessage(
        'Moderation APIs are not configured. Cannot load the submissions list.',
      );
      setRows([]);
      setTotalItems(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    setStatusMessage('');

    try {
      // Virtual order: articles → WP blogs → podcasts (All only).
      // Articles API: pending → article_status 3, approved → article_status 1.
      const articleQueue =
        writtenQueue === 'approved' ? 'approved' : 'pending';
      const articleApiPageSize = 20;
      const rangeStart = (currentPage - 1) * pageSize;
      const rangeEnd = rangeStart + pageSize;

      let articleRows: ModerationSubmissionRow[] = [];
      let articleTotal = 0;

      if (articlesConfigured) {
        // Request the articles API page that covers this virtual range
        // (`{ page, offset: 20, article_status: 3|1 }`).
        const articleApiPage =
          Math.floor(rangeStart / articleApiPageSize) + 1;
        const articleResult = await fetchArticleModerationRows({
          queue: articleQueue,
          page: articleApiPage,
          pageSize: articleApiPageSize,
          title: apiFilters.title,
          category: apiFilters.category,
          authorName: apiFilters.userName,
          mbpId: apiFilters.mbpId,
        }).catch(() => ({
          rows: [] as ModerationSubmissionRow[],
          total: 0,
        }));

        articleTotal = articleResult.total;
        const apiStart = (articleApiPage - 1) * articleApiPageSize;
        const sliceStart = Math.max(0, rangeStart - apiStart);
        const sliceEnd = Math.max(sliceStart, rangeEnd - apiStart);
        articleRows = articleResult.rows.slice(sliceStart, sliceEnd);

        // If UI page spans a second articles API page, fetch it too.
        const needsNextApiPage =
          rangeEnd > apiStart + articleApiPageSize &&
          rangeStart < articleTotal;
        if (needsNextApiPage) {
          const nextResult = await fetchArticleModerationRows({
            queue: articleQueue,
            page: articleApiPage + 1,
            pageSize: articleApiPageSize,
            title: apiFilters.title,
            category: apiFilters.category,
            authorName: apiFilters.userName,
            mbpId: apiFilters.mbpId,
          }).catch(() => ({
            rows: [] as ModerationSubmissionRow[],
            total: articleTotal,
          }));
          const nextStart = articleApiPage * articleApiPageSize;
          const nextSliceStart = Math.max(0, rangeStart - nextStart);
          const nextSliceEnd = Math.max(
            nextSliceStart,
            rangeEnd - nextStart,
          );
          articleRows = [
            ...articleRows,
            ...nextResult.rows.slice(nextSliceStart, nextSliceEnd),
          ];
          articleTotal = nextResult.total || articleTotal;
        }
      }

      const podcastTotal = tab === 'all' ? podcastRows.length : 0;

      const pageRows: ModerationSubmissionRow[] = [];

      // Segment 1 — articles (already sliced to this virtual page)
      if (rangeStart < articleTotal) {
        pageRows.push(...articleRows);
      }

      // Segment 2 — WP blogs (server-paginated; map virtual index → blog page(s))
      const blogVirtualStart = articleTotal;
      const blogSlotsNeeded = Math.max(
        0,
        rangeEnd - Math.max(rangeStart, blogVirtualStart),
      );
      let blogTotal = 0;

      if (blogConfigured && blogSlotsNeeded > 0) {
        let blogCursor = Math.max(0, rangeStart - blogVirtualStart);
        let blogRemaining = blogSlotsNeeded;

        // A UI page can start mid–WP-page and spill into the next one
        // (e.g. need 10 blogs starting at index 5 → WP page 1 items 5–9 + page 2 items 0–4).
        while (blogRemaining > 0) {
          const blogPage = Math.floor(blogCursor / pageSize) + 1;
          const offsetInPage = blogCursor % pageSize;
          const blogResult = await fetchWrittenModerationRows({
            queue: writtenQueue,
            filters: apiFilters,
            page: blogPage,
            pageSize,
          });
          blogTotal = blogResult.total;

          if (
            blogResult.rows.length === 0 ||
            offsetInPage >= blogResult.rows.length
          ) {
            break;
          }

          const chunk = blogResult.rows.slice(
            offsetInPage,
            offsetInPage + blogRemaining,
          );
          if (chunk.length === 0) break;

          pageRows.push(...chunk);
          blogRemaining -= chunk.length;
          blogCursor += chunk.length;

          if (blogCursor >= blogTotal) break;
          // Last item of this WP page — continue loop for the next page.
          if (offsetInPage + chunk.length < pageSize) break;
        }
      } else if (blogConfigured) {
        // Still need blog total for pagination even when this page is articles-only.
        const blogResult = await fetchWrittenModerationRows({
          queue: writtenQueue,
          filters: apiFilters,
          page: 1,
          pageSize: 1,
        });
        blogTotal = blogResult.total;
      }

      // Segment 3 — podcasts (All tab)
      if (tab === 'all' && podcastTotal > 0) {
        const podcastVirtualStart = articleTotal + blogTotal;
        if (rangeEnd > podcastVirtualStart) {
          const podcastIndexStart = Math.max(
            0,
            rangeStart - podcastVirtualStart,
          );
          const podcastSlots = Math.max(
            0,
            rangeEnd - Math.max(rangeStart, podcastVirtualStart),
          );
          pageRows.push(
            ...podcastRows.slice(
              podcastIndexStart,
              podcastIndexStart + podcastSlots,
            ),
          );
        }
      }

      setRows(pageRows);
      setTotalItems(articleTotal + blogTotal + podcastTotal);
    } catch (error) {
      setRows([]);
      setTotalItems(0);
      setStatusMessage(
        error instanceof Error
          ? error.message
          : 'Failed to load moderation list.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    writtenQueue,
    apiFilters,
    currentPage,
    pageSize,
    tab,
    podcastRows,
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
    if (mode !== 'approved' || rows.length === 0) return;
    let cancelled = false;

    async function mergeFeaturedFromApi() {
      try {
        const placements = await listAllFeatured({
          featured: true,
          include_expired: false,
        });
        if (cancelled) return;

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
          matchesModerationFilters(row, filters),
      ),
    [rows, tab, filters],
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
  const pageRows =
    tab === 'podcast'
      ? filteredRows.slice(
          (safePage - 1) * pageSize,
          safePage * pageSize,
        )
      : filteredRows;
  const visiblePages = getVisiblePages(safePage, totalPages);
  const filterCount = countModerationFilterSelections(filters);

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
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(row.id);
        return next;
      });
      const msg = `“${row.title}” approved and moved to Approved submissions.`;
      setStatusMessage(msg);
      setToast({ message: msg, type: 'success' });
      void reloadQueues();
    } catch (error) {
      const errMsg =
        error instanceof Error
          ? error.message
          : 'Approve failed. Please try again.';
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
      if (rejectRow.contentType === 'podcast') {
        // Podcast API has no rejected status; draft is the closest non-public state.
        await changePodcastModerationStatus({
          postId: rejectRow.sourceId,
          status: 'draft',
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
      const msg = `“${rejectRow.title}” rejected (${payload.reason}).`;
      setStatusMessage(msg);
      setToast({ message: msg, type: 'error' });
      setRejectRow(null);
      void reloadQueues();
    } catch (error) {
      const errMsg =
        error instanceof Error
          ? error.message
          : 'Reject failed. Please try again.';
      setStatusMessage(errMsg);
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleSavePublishingSettings(
    row: ModerationSubmissionRow,
    settings: PublishingSettings,
  ) {
    const result = await syncFeaturedPlacementFromSettings(row, settings, {
      actorUserId:
        user?.userId != null ? String(user.userId) : undefined,
    });
    const nextMap = {
      ...settingsMap,
      [row.id]: settings,
    };
    setSettingsMap(nextMap);
    writePublishingSettingsMap(nextMap);
    setPublishedMap((prev) => ({
      ...prev,
      [row.id]: settings.publishStory,
    }));
    setPublishRow(null);
    setStatusMessage(
      settings.publishStory
        ? `${result.message} Publish status noted for “${row.title}”.`
        : result.message,
    );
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
                {MODERATION_TABS.map((item) => (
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
            <div className={`ux4g-table-responsive ${styles.tableScroll}`}>
              <table
                className={`ux4g-table ${styles.table} ${
                  mode === 'approved' ? styles.tableApproved : ''
                }`}
              >
                <caption className={styles.visuallyHidden}>{title}</caption>
                <colgroup>
                  <col className={styles.colTitle} />
                  <col className={styles.colType} />
                  <col className={styles.colSubmittedBy} />
                  <col className={styles.colUserType} />
                  <col className={styles.colState} />
                  {mode === 'approved' ? (
                    <>
                      <col className={styles.colDistrict} />
                      <col className={styles.colDate} />
                      <col className={styles.colPublished} />
                    </>
                  ) : (
                    <>
                      <col className={styles.colDistrict} />
                      <col className={styles.colDate} />
                    </>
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
                    <th scope="col">
                      <span
                        className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                      >
                        State
                      </span>
                    </th>
                    {mode === 'approved' ? (
                      <>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            District
                          </span>
                        </th>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            Approved on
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
                      <>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            District
                          </span>
                        </th>
                        <th scope="col">
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                          >
                            Submitted
                          </span>
                        </th>
                      </>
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
                        colSpan={mode === 'approved' ? 9 : 8}
                        className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                      >
                        {loading
                          ? tab === 'podcast'
                            ? 'Loading Podcasts of Young India…'
                            : 'Loading from WordPress fetch-blog-list…'
                          : statusMessage
                            ? statusMessage
                            : tab === 'podcast'
                              ? mode === 'pending'
                                ? 'No pending podcasts in the moderation queue.'
                                : 'No approved podcasts are available.'
                              : 'No submissions match the selected filters.'}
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
                          {row.typeLabel}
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
                        <td
                          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.cellTruncate}`}
                        >
                          {row.state}
                        </td>
                        {mode === 'approved' ? (
                          <>
                            <td
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.cellTruncate}`}
                              title={row.district}
                            >
                              {row.district}
                            </td>
                            <td
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.dateCell}`}
                            >
                              {row.dateLabel}
                            </td>
                            <td className={styles.colPublished}>
                              <button
                                type="button"
                                className={`${styles.publishToggle} ${
                                  publishedMap[row.id]
                                    ? styles.publishToggleOn
                                    : ''
                                }`}
                                aria-pressed={Boolean(publishedMap[row.id])}
                                aria-label={`Toggle published for ${row.title}`}
                                onClick={() =>
                                  setPublishedMap((prev) => ({
                                    ...prev,
                                    [row.id]: !prev[row.id],
                                  }))
                                }
                              >
                                <span className={styles.publishKnob} />
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.cellTruncate}`}
                            >
                              {row.district}
                            </td>
                            <td
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.dateCell}`}
                            >
                              {row.dateLabel}
                            </td>
                          </>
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
                            ) : (
                              <button
                                type="button"
                                className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.iconBtn} ${
                                  settingsMap[row.id]?.featuredStory
                                    ? styles.iconBtnStarActive
                                    : ''
                                }`}
                                aria-label={`Publishing settings for ${row.title}`}
                                onClick={() => setPublishRow(row)}
                              >
                                {settingsMap[row.id]?.featuredStory ? (
                                  <ModerationStarFilledIcon />
                                ) : (
                                  <ModerationStarIcon />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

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
          </div>
        </div>
      </section>

      <ModerationFiltersPopup
        open={filtersOpen}
        appliedFilters={filters}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setCurrentPage(1);
        }}
      />

      <PublishingSettingsPopup
        open={Boolean(publishRow)}
        row={publishRow}
        initialSettings={
          publishRow
            ? (settingsMap[publishRow.id] ?? {
                ...EMPTY_PUBLISHING_SETTINGS,
                publishStory: Boolean(publishedMap[publishRow.id]),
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
