'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { SUCCESS_STORIES_HOME_HREF } from '@/constants/constants';
import { useApp } from '@/contexts/context';
import { Toast } from '@/components/ui/Toast/Toast';
import {
  CreateNewStoryModal,
  CREATE_STORY_MODAL_ID,
} from '@/components/admin/create/CreateNewStoryModal';
import { ADMIN_CONTENT_TYPES, ADMIN_STATUSES } from '@/data/admin-stories';
import type { AdminStoryRow } from '@/data/admin-stories';
import { createArticle, fetchMyArticles, getArticle } from '@/lib/api/articles';
import {
  fetchBlogModerationList,
  fetchWrittenStoryDetails,
  postBlog,
} from '@/lib/api/blog-moderation';
import { getPodcastApiItems } from '@/lib/api/podcasts';
import { fetchPodcastEpisodesInBrowser } from '@/lib/api/podcasts';
import {
  adminContentTypeToQueryParam,
  isMyStoriesTypeParam,
  readCachedMyStoriesTypeParam,
  resolveMyStoriesContentType,
  resolveMyStoriesTypeParam,
  writeCachedMyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';
import {
  buildMyStoriesListCacheKey,
  clearMyStoriesListCacheStale,
  invalidateMyStoriesListCache,
  isMyStoriesListCacheStale,
  readMyStoriesListCache,
  writeMyStoriesListCache,
} from '@/lib/admin/my-stories-list-cache';
import { enrichAdminStoryRowsWithEngagement } from '@/lib/admin/admin-row-engagement';
import { getWrittenStoryCategoryNames } from '@/lib/api/written-story-categories';
import {
  adminStatusToArticleStatus,
  mapArticleToAdminStoryRow,
} from '@/lib/mappers/article-to-admin-row';
import { mapArticleApiToCreatePayload } from '@/lib/mappers/article-to-create-payload';
import {
  adminStatusToBlogStatuses,
  mapBlogsToAdminStoryRows,
} from '@/lib/mappers/blog-to-admin-row';
import { mapBlogApiToCreatePayload } from '@/lib/mappers/blog-to-create-payload';
import {
  mapPodcastEpisodeToAdminStoryRow,
  mapPodcastItemsToAdminStoryRows,
} from '@/lib/mappers/podcast-to-admin-row';

import { DateRangeFilter, MultiSelectFilter } from './ManagementFilters';
import { ManagementStoriesTable } from './ManagementStoriesTable';
import {
  createEmptyFilters,
  matchesFilters,
  shouldIncludeArticles,
  shouldIncludePodcasts,
  shouldIncludeWrittenStories,
  type FilterKey,
  type FiltersState,
  type OpenFilter,
} from './management-helpers';
import { PlusIcon } from './AdminIcons';
import styles from './admin-management.module.css';

export function SuccessStoriesManagement() {
  const { user } = useApp();
  const authorUserId = user?.userId != null ? String(user.userId) : '';
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const typeFromUrl = searchParams.get('type');
  const contentTypeFromUrl = resolveMyStoriesContentType(typeFromUrl);
  const managementTypeParam = resolveMyStoriesTypeParam(typeFromUrl);

  const titleId = useId();
  const filtersRef = useRef<HTMLDivElement>(null);
  const contentTypeFromUrlRef = useRef(contentTypeFromUrl);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [filters, setFilters] = useState<FiltersState>(() =>
    createEmptyFilters(contentTypeFromUrl),
  );
  const [openFilter, setOpenFilter] = useState<OpenFilter>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [articleRows, setArticleRows] = useState<AdminStoryRow[]>([]);
  const [blogRows, setBlogRows] = useState<AdminStoryRow[]>([]);
  const [podcastRows, setPodcastRows] = useState<AdminStoryRow[]>([]);
  /** Server-reported total for Article / Written Story; unused for Podcast. */
  const [listTotal, setListTotal] = useState(0);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<readonly string[]>(
    [],
  );

  useEffect(() => {
    let cancelled = false;
    void getWrittenStoryCategoryNames().then((names) => {
      if (!cancelled && names.length > 0) {
        setCategoryOptions(names);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Sync URL with session tab cache when `type` is missing. */
  useEffect(() => {
    if (isMyStoriesTypeParam(typeFromUrl)) {
      writeCachedMyStoriesTypeParam(typeFromUrl);
      return;
    }
    const cached = readCachedMyStoriesTypeParam();
    if (cached) {
      router.replace(`${pathname}?type=${cached}`);
    }
  }, [typeFromUrl, pathname, router]);

  /** Keep Content Type in sync when returning via breadcrumb / browser back. */
  useEffect(() => {
    if (contentTypeFromUrlRef.current === contentTypeFromUrl) return;
    contentTypeFromUrlRef.current = contentTypeFromUrl;
    setFilters((prev) => ({ ...prev, contentType: [contentTypeFromUrl] }));
    setCurrentPage(1);
  }, [contentTypeFromUrl]);

  const msgFromUrl = searchParams.get('msg') || searchParams.get('message');
  useEffect(() => {
    if (msgFromUrl) {
      invalidateMyStoriesListCache(managementTypeParam);
      setActionMessage(decodeURIComponent(msgFromUrl));
      if (typeof window !== 'undefined') {
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.delete('msg');
        newUrl.searchParams.delete('message');
        window.history.replaceState(
          {},
          '',
          newUrl.pathname + (newUrl.search ? newUrl.search : ''),
        );
      }
    }
  }, [msgFromUrl, managementTypeParam]);

  const listCacheFilters = useMemo(
    () => ({
      category: filters.category,
      status: filters.status,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    }),
    [filters.category, filters.status, filters.dateFrom, filters.dateTo],
  );

  const includeArticles = shouldIncludeArticles(filters);
  const includeWritten = shouldIncludeWrittenStories(filters);
  const includePodcast = shouldIncludePodcasts(filters);

  const loadArticles = useCallback(async () => {
    if (!includeArticles) {
      setArticleRows([]);
      return;
    }

    setListLoading(true);
    setListError(null);
    setBlogRows([]);
    setPodcastRows([]);

    const cacheKey = buildMyStoriesListCacheKey({
      type: 'article',
      page: currentPage,
      pageSize,
      filters: listCacheFilters,
      authorUserId,
    });

    if (!isMyStoriesListCacheStale('article')) {
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        setArticleRows(cached.rows);
        setListTotal(cached.listTotal);
        setListLoading(false);
        return;
      }
    }

    try {
      const categoryName =
        filters.category.length === 1 ? filters.category[0] : undefined;
      const articleStatus = adminStatusToArticleStatus(filters.status);
      const result = await fetchMyArticles({
        page: currentPage,
        offset: pageSize,
        category_name: categoryName,
        article_status: articleStatus,
      });
      const rows = result.data
        .map(mapArticleToAdminStoryRow)
        .filter((row): row is NonNullable<typeof row> => row != null);
      const enriched = await enrichAdminStoryRowsWithEngagement(rows);
      setArticleRows(enriched);
      setListTotal(result.meta.total);
      writeMyStoriesListCache(cacheKey, {
        rows: enriched,
        listTotal: result.meta.total,
      });
      clearMyStoriesListCacheStale('article');
    } catch (error) {
      setArticleRows([]);
      setListTotal(0);
      setListError(
        error instanceof Error ? error.message : 'Failed to load articles.',
      );
    } finally {
      setListLoading(false);
    }
  }, [
    includeArticles,
    filters.category,
    filters.status,
    currentPage,
    pageSize,
    listCacheFilters,
    authorUserId,
  ]);

  const loadBlogs = useCallback(async () => {
    if (!includeWritten) {
      setBlogRows([]);
      return;
    }

    if (!authorUserId) {
      setBlogRows([]);
      setListTotal(0);
      return;
    }

    setListLoading(true);
    setListError(null);
    setArticleRows([]);
    setPodcastRows([]);

    const cacheKey = buildMyStoriesListCacheKey({
      type: 'written',
      page: currentPage,
      pageSize,
      filters: listCacheFilters,
      authorUserId,
    });

    if (!isMyStoriesListCacheStale('written')) {
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        setBlogRows(cached.rows);
        setListTotal(cached.listTotal);
        setListLoading(false);
        return;
      }
    }

    try {
      const categoryName =
        filters.category.length === 1 ? filters.category[0] : undefined;
      const blogStatuses = adminStatusToBlogStatuses(filters.status);
      const result = await fetchBlogModerationList({
        page: currentPage,
        offset: pageSize,
        blog_status: blogStatuses,
        category_name: categoryName ?? '',
        blog_title: '',
        posted_date: '',
        category_id: '',
        author_name: '',
        blog_post_code: '',
        author_country: '',
        author_user_mbp_id: '',
        author_user_id: authorUserId,
      });
      const rows = mapBlogsToAdminStoryRows(result.blogs);
      const enriched = await enrichAdminStoryRowsWithEngagement(rows);
      setBlogRows(enriched);
      setListTotal(result.total);
      writeMyStoriesListCache(cacheKey, {
        rows: enriched,
        listTotal: result.total,
      });
      clearMyStoriesListCacheStale('written');
    } catch (error) {
      setBlogRows([]);
      setListTotal(0);
      setListError(
        error instanceof Error
          ? error.message
          : 'Failed to load written stories.',
      );
    } finally {
      setListLoading(false);
    }
  }, [
    includeWritten,
    authorUserId,
    filters.category,
    filters.status,
    currentPage,
    pageSize,
    listCacheFilters,
  ]);

  const loadPodcasts = useCallback(async () => {
    if (!includePodcast) {
      setPodcastRows([]);
      return;
    }

    setListLoading(true);
    setListError(null);
    setArticleRows([]);
    setBlogRows([]);

    const cacheKey = buildMyStoriesListCacheKey({
      type: 'podcast',
      page: 1,
      pageSize,
      filters: listCacheFilters,
      authorUserId,
    });

    if (!isMyStoriesListCacheStale('podcast')) {
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        setPodcastRows(cached.rows);
        setListTotal(cached.listTotal);
        setListLoading(false);
        return;
      }
    }

    try {
      let rows: AdminStoryRow[] = [];
      try {
        const items = await getPodcastApiItems();
        rows = mapPodcastItemsToAdminStoryRows(items);
      } catch {
        rows = [];
      }

      if (rows.length === 0) {
        const episodes = await fetchPodcastEpisodesInBrowser();
        rows = episodes.map(mapPodcastEpisodeToAdminStoryRow);
      }

      setPodcastRows(rows);
      setListTotal(rows.length);
      writeMyStoriesListCache(cacheKey, {
        rows,
        listTotal: rows.length,
      });
      clearMyStoriesListCacheStale('podcast');
    } catch (error) {
      setPodcastRows([]);
      setListTotal(0);
      setListError(
        error instanceof Error ? error.message : 'Failed to load podcasts.',
      );
    } finally {
      setListLoading(false);
    }
  }, [includePodcast, pageSize, listCacheFilters, authorUserId]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  useEffect(() => {
    void loadBlogs();
  }, [loadBlogs]);

  useEffect(() => {
    void loadPodcasts();
  }, [loadPodcasts]);

  /** Active content-type rows only (single type at a time). */
  const activeRows = useMemo(() => {
    const rows: AdminStoryRow[] = [];
    if (includeArticles) rows.push(...articleRows);
    else if (includeWritten) rows.push(...blogRows);
    else if (includePodcast) rows.push(...podcastRows);

    return rows
      .filter((row) => matchesFilters(row, filters))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  }, [
    includeArticles,
    includeWritten,
    includePodcast,
    articleRows,
    blogRows,
    podcastRows,
    filters,
  ]);

  const totalItems = includePodcast ? activeRows.length : listTotal;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize) || 1);
  const safePage = Math.min(currentPage, totalPages);

  const pageRows = useMemo(() => {
    if (includePodcast) {
      const rangeStart = (safePage - 1) * pageSize;
      return activeRows.slice(rangeStart, rangeStart + pageSize);
    }
    // Article / Written Story: API already returned the current page.
    return activeRows;
  }, [includePodcast, activeRows, safePage, pageSize]);

  async function duplicateStory(row: AdminStoryRow) {
    if (row.type !== 'Article' && row.type !== 'Written Story') return;

    setActionMessage(null);
    setActionError(null);
    setDuplicatingId(row.id);

    try {
      if (row.type === 'Article') {
        const sourceId =
          row.id?.trim() ||
          (row.articleId != null ? String(row.articleId) : '');
        if (!sourceId) {
          setActionError('Cannot duplicate: article id is missing.');
          return;
        }

        const article = await getArticle(sourceId);
        const payload = mapArticleApiToCreatePayload(article, {
          articleStatus: 4,
          useTodayPostedDate: true,
          isDuplicate: true,
        });
        await createArticle(payload);
        setActionMessage(`Draft copy created for “${payload.article_title}”.`);
        invalidateMyStoriesListCache('article');
        await loadArticles();
        return;
      }

      const raw = row.id?.trim() ?? '';
      const blogId = raw.startsWith('written-')
        ? raw.slice('written-'.length)
        : raw;
      if (!blogId) {
        setActionError('Cannot duplicate: blog id is missing.');
        return;
      }

      const details = await fetchWrittenStoryDetails(blogId);
      if (!details?.blog) {
        throw new Error('Failed to load written story for duplicate.');
      }

      const payload = mapBlogApiToCreatePayload(details.blog, {
        blogStatus: 4,
        useTodayPostedDate: true,
        isDuplicate: true,
      });
      await postBlog(payload);
      setActionMessage(`Draft copy created for “${payload.blog_title}”.`);
      invalidateMyStoriesListCache('written');
      await loadBlogs();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Failed to duplicate story.',
      );
    } finally {
      setDuplicatingId(null);
    }
  }

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (
        filtersRef.current &&
        !filtersRef.current.contains(event.target as Node)
      ) {
        setOpenFilter(null);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenFilter(null);
    }

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  function updateFilter<K extends 'dateFrom' | 'dateTo'>(
    key: K,
    value: FiltersState[K],
  ) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  }

  function toggleFilter(key: FilterKey, value: string) {
    if (key === 'contentType') {
      // Exclusive single-select; never allow empty (no All fan-out).
      setFilters((prev) => {
        if (prev.contentType.length === 1 && prev.contentType[0] === value) {
          return prev;
        }
        return { ...prev, contentType: [value] };
      });

      if (
        !(filters.contentType.length === 1 && filters.contentType[0] === value)
      ) {
        const typeParam = adminContentTypeToQueryParam(value);
        if (typeParam) {
          writeCachedMyStoriesTypeParam(typeParam);
        }
        const params = new URLSearchParams(searchParams.toString());
        if (typeParam) {
          params.set('type', typeParam);
        } else {
          params.delete('type');
        }
        const query = params.toString();
        router.replace(query ? `${pathname}?${query}` : pathname);
        setCurrentPage(1);
      }
      return;
    }

    setFilters((prev) => {
      const selected = prev[key];
      return {
        ...prev,
        [key]: selected.includes(value)
          ? selected.filter((item) => item !== value)
          : [...selected, value],
      };
    });
    setCurrentPage(1);
  }

  function toggleOpenFilter(key: Exclude<OpenFilter, null>) {
    setOpenFilter((current) => (current === key ? null : key));
  }

  return (
    <div className={`ux4g-container-fluid ${styles.page}`}>
      <div className={`ux4g-container-fluid ${styles.inner}`}>
        <nav
          className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.breadcrumb}`}
          aria-label="Breadcrumb"
        >
          <Link href={SUCCESS_STORIES_HOME_HREF} prefetch={false} className="ux4g-text-primary">
            Success Stories
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>My Stories</span>
        </nav>

        <header className={styles.header}>
          <h1
            id={titleId}
            className={`ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.title}`}
          >
            My Stories
          </h1>
          <p
            className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.subtitle}`}
          >
            Manage stories, podcasts, and reels displayed on MY Bharat platform.
          </p>
        </header>

        <div className={styles.content}>
          <div
            className={styles.toolbar}
            role="toolbar"
            aria-label="Story filters and actions"
          >
            <div ref={filtersRef} className={styles.filters}>
              <MultiSelectFilter
                filterKey="contentType"
                label="Content Type"
                options={ADMIN_CONTENT_TYPES}
                selected={filters.contentType}
                open={openFilter === 'contentType'}
                onOpen={toggleOpenFilter}
                onToggle={toggleFilter}
              />
              <MultiSelectFilter
                filterKey="category"
                label="Category"
                options={categoryOptions}
                selected={filters.category}
                open={openFilter === 'category'}
                onOpen={toggleOpenFilter}
                onToggle={toggleFilter}
              />
              <MultiSelectFilter
                filterKey="status"
                label="Status"
                options={ADMIN_STATUSES}
                selected={filters.status}
                open={openFilter === 'status'}
                onOpen={toggleOpenFilter}
                onToggle={toggleFilter}
              />
              <DateRangeFilter
                dateFrom={filters.dateFrom}
                dateTo={filters.dateTo}
                open={openFilter === 'dateRange'}
                onOpen={() => toggleOpenFilter('dateRange')}
                onChange={updateFilter}
              />
            </div>

            <button
              type="button"
              className={`ux4g-btn ux4g-btn-primary ux4g-btn-md open-modal-btn ${styles.createBtn}`}
              data-modal-target={CREATE_STORY_MODAL_ID}
              onClick={() => setCreateModalOpen(true)}
            >
              <PlusIcon />
              Create New Story
            </button>
          </div>

          <CreateNewStoryModal
            open={createModalOpen}
            onClose={() => setCreateModalOpen(false)}
            managementTypeParam={managementTypeParam}
          />

          {actionMessage ? (
            <Toast
              message={actionMessage}
              duration={3000}
              onClose={() => setActionMessage(null)}
            />
          ) : null}
          {actionError ? (
            <p
              className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.actionError}`}
              role="alert"
            >
              {actionError}
            </p>
          ) : null}

          <ManagementStoriesTable
            titleId={titleId}
            rows={pageRows}
            loading={listLoading}
            error={listError}
            safePage={safePage}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            duplicatingId={duplicatingId}
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
            onDuplicate={(row) => {
              void duplicateStory(row);
            }}
          />
        </div>
      </div>
    </div>
  );
}
