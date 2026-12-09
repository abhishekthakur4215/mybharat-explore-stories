'use client';

import { useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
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
  BLOG_MODERATION_STATUS,
  fetchMyBlogs,
  fetchWrittenStoryDetails,
  postBlog,
} from '@/lib/api/blog-moderation';
import { fetchPodcastManagementList } from '@/lib/api/podcast-moderation';
import {
  fetchPodcastAdminItem,
  mapPodcastItemToDuplicateFormInput,
  savePodcastFromForm,
} from '@/lib/api/podcast-write';
import {
  fetchReel,
  fetchReels,
  postReel,
  type PostReelPayload,
} from '@/lib/api/reels';
import { parseTagNamesFromApi } from '@/lib/mappers/tag-fields';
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
import {
  getStoredMediaItem,
  listStoredMediaItems,
  mapStoredMediaToAdminStoryRow,
  saveStoredMediaItem,
} from '@/lib/admin/media-local-store';
import { enrichAdminStoryRowsWithEngagement } from '@/lib/admin/admin-row-engagement';
import { getWrittenStoryCategoryTagsMap } from '@/lib/api/written-story-categories';
import {
  replaceBrowserSearchParams,
} from '@/lib/url/replace-browser-url';
import { mapArticleToAdminStoryRow } from '@/lib/mappers/article-to-admin-row';
import { mapArticleApiToCreatePayload } from '@/lib/mappers/article-to-create-payload';
import { mapBlogsToAdminStoryRows } from '@/lib/mappers/blog-to-admin-row';
import { mapBlogApiToCreatePayload } from '@/lib/mappers/blog-to-create-payload';
import {
  buildMyStoriesArticlesParams,
  buildMyStoriesFetchBlogPayload,
  buildMyStoriesPodcastListFilters,
} from '@/lib/mappers/my-stories-list-filters';
import { mapPodcastItemsToAdminStoryRows } from '@/lib/mappers/podcast-to-admin-row';
import {
  adminStatusesToReelStatuses,
  mapReelItemsToAdminStoryRows,
} from '@/lib/mappers/reel-to-admin-row';

import { DateRangeFilter, MultiSelectFilter } from './ManagementFilters';
import { ManagementStoriesTable } from './ManagementStoriesTable';
import {
  createEmptyFilters,
  matchesFilters,
  shouldIncludeArticles,
  shouldIncludeMedia,
  shouldIncludePodcasts,
  shouldIncludeReels,
  shouldIncludeWrittenStories,
  type FilterKey,
  type FiltersState,
  type MyStoriesActionToast,
  type OpenFilter,
  normalizeMyStoriesActionMessage,
} from './management-helpers';
import { PlusIcon } from './AdminIcons';
import { SOMETHING_WENT_WRONG } from '@/constants/constants';
import styles from './admin-management.module.css';

export function SuccessStoriesManagement() {
  const { user } = useApp();
  const authorUserId = user?.userId != null ? String(user.userId) : '';
  const searchParams = useSearchParams();
  const typeFromUrl = searchParams.get('type');
  const contentTypeFromUrl = resolveMyStoriesContentType(typeFromUrl);

  const titleId = useId();
  const filtersRef = useRef<HTMLDivElement>(null);
  const contentTypeFromUrlRef = useRef(contentTypeFromUrl);
  const podcastInflightRef = useRef<{
    key: string;
    generation: number;
    promise: Promise<void>;
  } | null>(null);
  const reelInflightRef = useRef<{
    key: string;
    generation: number;
    promise: Promise<void>;
  } | null>(null);
  const listFetchGenerationRef = useRef(0);
  const articleInflightRef = useRef<{
    key: string;
    generation: number;
    promise: Promise<void>;
  } | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [filters, setFilters] = useState<FiltersState>(() =>
    createEmptyFilters(contentTypeFromUrl),
  );
  const managementTypeParam = useMemo(() => {
    const fromTab = adminContentTypeToQueryParam(filters.contentType[0] ?? '');
    return fromTab ?? resolveMyStoriesTypeParam(typeFromUrl);
  }, [filters.contentType, typeFromUrl]);

  const markListFiltersChanged = useCallback(() => {
    listFetchGenerationRef.current += 1;
    const cacheType = adminContentTypeToQueryParam(filters.contentType[0] ?? '');
    if (cacheType) {
      invalidateMyStoriesListCache(cacheType);
    }
  }, [filters.contentType]);
  const [openFilter, setOpenFilter] = useState<OpenFilter>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [articleRows, setArticleRows] = useState<AdminStoryRow[]>([]);
  const [blogRows, setBlogRows] = useState<AdminStoryRow[]>([]);
  const [podcastRows, setPodcastRows] = useState<AdminStoryRow[]>([]);
  const [reelRows, setReelRows] = useState<AdminStoryRow[]>([]);
  const [mediaRows, setMediaRows] = useState<AdminStoryRow[]>([]);
  /** Server-reported total for Article / Blog / Podcast / Reel. */
  const [listTotal, setListTotal] = useState(0);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<MyStoriesActionToast | null>(
    null,
  );
  const [categoryOptions, setCategoryOptions] = useState<readonly string[]>(
    [],
  );

  useEffect(() => {
    let cancelled = false;
    void getWrittenStoryCategoryTagsMap().then((map) => {
      const names = Object.keys(map);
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
      replaceBrowserSearchParams((params) => {
        params.set('type', cached);
      });
    }
  }, [typeFromUrl]);

  /** Keep Content Type in sync when returning via breadcrumb / browser back. */
  useEffect(() => {
    if (contentTypeFromUrlRef.current === contentTypeFromUrl) return;
    contentTypeFromUrlRef.current = contentTypeFromUrl;
    setFilters((prev) => ({ ...prev, contentType: [contentTypeFromUrl] }));
    setCurrentPage(1);
  }, [contentTypeFromUrl]);

  const msgFromUrl = searchParams.get('msg') || searchParams.get('message');
  const returnRefreshTimersRef = useRef<number[]>([]);
  const handledReturnMsgRef = useRef<string | null>(null);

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
  const includeReels = shouldIncludeReels(filters);
  const includeMedia = shouldIncludeMedia(filters);

  type LoadListOptions = { bypassCache?: boolean };

  const loadArticles = useCallback(async (options?: LoadListOptions) => {
    if (!includeArticles) {
      setArticleRows([]);
      return;
    }

    if (!authorUserId) {
      setArticleRows([]);
      setListTotal(0);
      return;
    }

    const generation = listFetchGenerationRef.current;
    const queryFilters = filters;
    const queryPage = currentPage;
    const queryPageSize = pageSize;
    const queryListCacheFilters = listCacheFilters;

    const cacheKey = buildMyStoriesListCacheKey({
      type: 'article',
      page: queryPage,
      pageSize: queryPageSize,
      filters: queryListCacheFilters,
      authorUserId,
    });

    if (
      !options?.bypassCache &&
      !isMyStoriesListCacheStale('article')
    ) {
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        if (generation !== listFetchGenerationRef.current) return;
        setArticleRows(cached.rows);
        setListTotal(cached.listTotal);
        setListLoading(false);
        return;
      }
    }

    if (
      !options?.bypassCache &&
      articleInflightRef.current?.key === cacheKey &&
      articleInflightRef.current.generation === generation
    ) {
      await articleInflightRef.current.promise;
      if (generation !== listFetchGenerationRef.current) return;
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        setArticleRows(cached.rows);
        setListTotal(cached.listTotal);
      }
      return;
    }

    const run = async () => {
      setListLoading(true);
      setListError(null);
      setBlogRows([]);
      setPodcastRows([]);
      setReelRows([]);
      setMediaRows([]);

      try {
        const result = await fetchMyArticles(
          buildMyStoriesArticlesParams(
            queryFilters,
            queryPage,
            queryPageSize,
          ),
        );
        if (generation !== listFetchGenerationRef.current) return;

        const rows = result.data
          .map(mapArticleToAdminStoryRow)
          .filter((row): row is NonNullable<typeof row> => row != null);
        const enriched = await enrichAdminStoryRowsWithEngagement(rows);
        if (generation !== listFetchGenerationRef.current) return;

        setArticleRows(enriched);
        setListTotal(result.meta.total);
        writeMyStoriesListCache(cacheKey, {
          rows: enriched,
          listTotal: result.meta.total,
        });
        clearMyStoriesListCacheStale('article');
      } catch {
        if (generation !== listFetchGenerationRef.current) return;
        setArticleRows([]);
        setListTotal(0);
        setListError(SOMETHING_WENT_WRONG);
      } finally {
        if (generation === listFetchGenerationRef.current) {
          setListLoading(false);
        }
      }
    };

    const promise = run();
    articleInflightRef.current = { key: cacheKey, generation, promise };
    try {
      await promise;
    } finally {
      if (articleInflightRef.current?.promise === promise) {
        articleInflightRef.current = null;
      }
    }
  }, [
    includeArticles,
    authorUserId,
    filters,
    currentPage,
    pageSize,
    listCacheFilters,
  ]);

  const loadBlogs = useCallback(async (options?: LoadListOptions) => {
    if (!includeWritten) {
      setBlogRows([]);
      return;
    }

    if (!authorUserId) {
      setBlogRows([]);
      setListTotal(0);
      return;
    }

    const generation = listFetchGenerationRef.current;
    const queryFilters = filters;
    const queryPage = currentPage;
    const queryPageSize = pageSize;
    const queryListCacheFilters = listCacheFilters;

    setListLoading(true);
    setListError(null);
    setArticleRows([]);
    setPodcastRows([]);
    setReelRows([]);
    setMediaRows([]);

    const cacheKey = buildMyStoriesListCacheKey({
      type: 'written',
      page: queryPage,
      pageSize: queryPageSize,
      filters: queryListCacheFilters,
      authorUserId,
    });

    if (
      !options?.bypassCache &&
      !isMyStoriesListCacheStale('written')
    ) {
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        if (generation !== listFetchGenerationRef.current) return;
        setBlogRows(cached.rows);
        setListTotal(cached.listTotal);
        setListLoading(false);
        return;
      }
    }

    try {
      const result = await fetchMyBlogs(
        buildMyStoriesFetchBlogPayload(
          queryFilters,
          queryPage,
          queryPageSize,
        ),
      );
      if (generation !== listFetchGenerationRef.current) return;

      const rows = mapBlogsToAdminStoryRows(result.blogs);
      const enriched = await enrichAdminStoryRowsWithEngagement(rows);
      if (generation !== listFetchGenerationRef.current) return;

      setBlogRows(enriched);
      setListTotal(result.total);
      writeMyStoriesListCache(cacheKey, {
        rows: enriched,
        listTotal: result.total,
      });
      clearMyStoriesListCacheStale('written');
    } catch {
      if (generation !== listFetchGenerationRef.current) return;
      setBlogRows([]);
      setListTotal(0);
      setListError(SOMETHING_WENT_WRONG);
    } finally {
      if (generation === listFetchGenerationRef.current) {
        setListLoading(false);
      }
    }
  }, [
    includeWritten,
    authorUserId,
    filters,
    currentPage,
    pageSize,
    listCacheFilters,
  ]);

  const loadPodcasts = useCallback(async (options?: LoadListOptions) => {
    if (!includePodcast) {
      setPodcastRows([]);
      return;
    }

    if (!authorUserId) {
      setPodcastRows([]);
      setListTotal(0);
      return;
    }

    const generation = listFetchGenerationRef.current;
    const queryFilters = filters;
    const queryPage = currentPage;
    const queryPageSize = pageSize;
    const queryListCacheFilters = listCacheFilters;

    const cacheKey = buildMyStoriesListCacheKey({
      type: 'podcast',
      page: queryPage,
      pageSize: queryPageSize,
      filters: queryListCacheFilters,
      authorUserId,
    });

    if (
      !options?.bypassCache &&
      !isMyStoriesListCacheStale('podcast')
    ) {
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        if (generation !== listFetchGenerationRef.current) return;
        setPodcastRows(cached.rows);
        setListTotal(cached.listTotal);
        setListLoading(false);
        return;
      }
    }

    if (
      !options?.bypassCache &&
      podcastInflightRef.current?.key === cacheKey &&
      podcastInflightRef.current.generation === generation
    ) {
      await podcastInflightRef.current.promise;
      if (generation !== listFetchGenerationRef.current) return;
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        setPodcastRows(cached.rows);
        setListTotal(cached.listTotal);
      }
      return;
    }

    const run = async () => {
      setListLoading(true);
      setListError(null);
      setArticleRows([]);
      setBlogRows([]);
      setReelRows([]);
      setMediaRows([]);

      try {
        const result = await fetchPodcastManagementList({
          page: queryPage,
          pageSize: queryPageSize,
          ...buildMyStoriesPodcastListFilters(queryFilters),
        });
        if (generation !== listFetchGenerationRef.current) return;

        const rows = mapPodcastItemsToAdminStoryRows(result.items, {
          createdByFallback: user?.name?.trim() || undefined,
        });
        setListTotal(result.total);
        writeMyStoriesListCache(cacheKey, {
          rows,
          listTotal: result.total,
        });

        if (generation !== listFetchGenerationRef.current) return;
        setPodcastRows(rows);
        clearMyStoriesListCacheStale('podcast');
      } catch {
        if (generation !== listFetchGenerationRef.current) return;
        setPodcastRows([]);
        setListTotal(0);
        setListError(SOMETHING_WENT_WRONG);
      } finally {
        if (generation === listFetchGenerationRef.current) {
          setListLoading(false);
        }
      }
    };

    const promise = run();
    podcastInflightRef.current = { key: cacheKey, generation, promise };
    try {
      await promise;
    } finally {
      if (podcastInflightRef.current?.promise === promise) {
        podcastInflightRef.current = null;
      }
    }
  }, [
    includePodcast,
    authorUserId,
    currentPage,
    pageSize,
    filters,
    listCacheFilters,
  ]);

  const loadReels = useCallback(async (options?: LoadListOptions) => {
    if (!includeReels) {
      setReelRows([]);
      return;
    }

    if (!authorUserId) {
      setReelRows([]);
      setListTotal(0);
      return;
    }

    const generation = listFetchGenerationRef.current;
    const queryFilters = filters;
    const queryPage = currentPage;
    const queryPageSize = pageSize;
    const queryListCacheFilters = listCacheFilters;

    const cacheKey = buildMyStoriesListCacheKey({
      type: 'reel',
      page: queryPage,
      pageSize: queryPageSize,
      filters: queryListCacheFilters,
      authorUserId,
    });

    if (!options?.bypassCache && !isMyStoriesListCacheStale('reel')) {
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        if (generation !== listFetchGenerationRef.current) return;
        setReelRows(cached.rows);
        setListTotal(cached.listTotal);
        setListLoading(false);
        return;
      }
    }

    if (
      !options?.bypassCache &&
      reelInflightRef.current?.key === cacheKey &&
      reelInflightRef.current.generation === generation
    ) {
      await reelInflightRef.current.promise;
      if (generation !== listFetchGenerationRef.current) return;
      const cached = readMyStoriesListCache(cacheKey);
      if (cached) {
        setReelRows(cached.rows);
        setListTotal(cached.listTotal);
      }
      return;
    }

    const run = async () => {
      setListLoading(true);
      setListError(null);
      setArticleRows([]);
      setBlogRows([]);
      setPodcastRows([]);
      setMediaRows([]);

      try {
        // Status filters server-side; category/date are still filtered client-side.
        const [result, categoryTagsMap] = await Promise.all([
          fetchReels({
            page: queryPage,
            offset: queryPageSize,
            statuses: adminStatusesToReelStatuses(queryFilters.status),
          }),
          getWrittenStoryCategoryTagsMap(),
        ]);
        if (generation !== listFetchGenerationRef.current) return;

        const mapped = mapReelItemsToAdminStoryRows(result.items, {
          createdByFallback: user?.name?.trim() || undefined,
          categoryTagsMap,
        });
        const rows = mapped.filter((row) =>
          matchesFilters(row, queryFilters),
        );
        const listTotal =
          queryFilters.category.length > 0 ||
          queryFilters.dateFrom ||
          queryFilters.dateTo
            ? rows.length
            : result.total;
        setListTotal(listTotal);
        writeMyStoriesListCache(cacheKey, {
          rows,
          listTotal,
        });

        if (generation !== listFetchGenerationRef.current) return;
        setReelRows(rows);
        clearMyStoriesListCacheStale('reel');
      } catch {
        if (generation !== listFetchGenerationRef.current) return;
        setReelRows([]);
        setListTotal(0);
        setListError(SOMETHING_WENT_WRONG);
      } finally {
        if (generation === listFetchGenerationRef.current) {
          setListLoading(false);
        }
      }
    };

    const promise = run();
    reelInflightRef.current = { key: cacheKey, generation, promise };
    try {
      await promise;
    } finally {
      if (reelInflightRef.current?.promise === promise) {
        reelInflightRef.current = null;
      }
    }
  }, [
    includeReels,
    authorUserId,
    currentPage,
    pageSize,
    filters,
    listCacheFilters,
    user?.name,
  ]);

  const loadMedia = useCallback(() => {
    if (!includeMedia) {
      setMediaRows([]);
      return;
    }

    setListError(null);
    setArticleRows([]);
    setBlogRows([]);
    setPodcastRows([]);
    setReelRows([]);

    const mapped = listStoredMediaItems(authorUserId || undefined).map(
      mapStoredMediaToAdminStoryRow,
    );
    const filtered = mapped.filter((row) => matchesFilters(row, filters));
    const start = (currentPage - 1) * pageSize;
    setMediaRows(filtered.slice(start, start + pageSize));
    setListTotal(filtered.length);
    setListLoading(false);
    clearMyStoriesListCacheStale('media');
    clearMyStoriesListCacheStale('image-gallery');
    clearMyStoriesListCacheStale('video');
  }, [includeMedia, authorUserId, filters, currentPage, pageSize]);

  const handleEditRow = useCallback((row: AdminStoryRow) => {
    const cacheType = adminContentTypeToQueryParam(row.type);
    if (!cacheType) return;
    invalidateMyStoriesListCache(cacheType);
  }, []);

  useEffect(() => {
    function refetchStaleLists() {
      if (includeArticles && isMyStoriesListCacheStale('article')) {
        void loadArticles({ bypassCache: true });
        return;
      }
      if (includeWritten && isMyStoriesListCacheStale('written')) {
        void loadBlogs({ bypassCache: true });
        return;
      }
      if (includePodcast && isMyStoriesListCacheStale('podcast')) {
        void loadPodcasts({ bypassCache: true });
        return;
      }
      if (includeReels && isMyStoriesListCacheStale('reel')) {
        void loadReels({ bypassCache: true });
        return;
      }
      if (includeMedia && isMyStoriesListCacheStale('media')) {
        loadMedia();
      }
    }

    window.addEventListener('pageshow', refetchStaleLists);
    return () => window.removeEventListener('pageshow', refetchStaleLists);
  }, [
    includeArticles,
    includeWritten,
    includePodcast,
    includeReels,
    includeMedia,
    loadArticles,
    loadBlogs,
    loadPodcasts,
    loadReels,
    loadMedia,
  ]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  useEffect(() => {
    void loadBlogs();
  }, [loadBlogs]);

  useEffect(() => {
    void loadPodcasts();
  }, [loadPodcasts]);

  useEffect(() => {
    void loadReels();
  }, [loadReels]);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  /** After create/edit save, force a fresh list (queued WP posts can lag). */
  useEffect(() => {
    if (!msgFromUrl) return;
    if (handledReturnMsgRef.current === msgFromUrl) return;
    handledReturnMsgRef.current = msgFromUrl;

    invalidateMyStoriesListCache(managementTypeParam);
    setFilters((prev) => ({
      ...createEmptyFilters(prev.contentType[0] ?? 'Blog'),
      contentType: prev.contentType,
    }));
    setCurrentPage(1);
    setActionToast({
      type: 'success',
      message: normalizeMyStoriesActionMessage(
        msgFromUrl,
        managementTypeParam,
      ),
    });

    const refetch = () => {
      if (managementTypeParam === 'article') {
        void loadArticles({ bypassCache: true });
        return;
      }
      if (managementTypeParam === 'podcast') {
        void loadPodcasts({ bypassCache: true });
        return;
      }
      if (managementTypeParam === 'reel') {
        void loadReels({ bypassCache: true });
        return;
      }
      if (
        managementTypeParam === 'media' ||
        managementTypeParam === 'image-gallery' ||
        managementTypeParam === 'video'
      ) {
        loadMedia();
        return;
      }
      void loadBlogs({ bypassCache: true });
    };

    refetch();
    returnRefreshTimersRef.current.forEach((id) => window.clearTimeout(id));
    returnRefreshTimersRef.current = [
      window.setTimeout(refetch, 2500),
      window.setTimeout(refetch, 8000),
    ];

    replaceBrowserSearchParams((params) => {
      params.delete('msg');
      params.delete('message');
    });
  }, [
    msgFromUrl,
    managementTypeParam,
    loadArticles,
    loadBlogs,
    loadPodcasts,
    loadReels,
    loadMedia,
  ]);

  useEffect(() => {
    return () => {
      returnRefreshTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  /** Active content-type rows only (single type at a time). */
  const activeRows = useMemo(() => {
    const rows: AdminStoryRow[] = [];
    if (includeArticles) rows.push(...articleRows);
    else if (includeWritten) rows.push(...blogRows);
    else if (includePodcast) rows.push(...podcastRows);
    else if (includeReels) rows.push(...reelRows);
    else if (includeMedia) rows.push(...mediaRows);

    return rows.sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0),
    );
  }, [
    includeArticles,
    includeWritten,
    includePodcast,
    includeReels,
    includeMedia,
    articleRows,
    blogRows,
    podcastRows,
    reelRows,
    mediaRows,
  ]);

  const totalItems = listTotal;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize) || 1);
  const safePage = Math.min(currentPage, totalPages);

  const pageRows = useMemo(() => activeRows, [activeRows]);

  async function duplicateStory(row: AdminStoryRow) {
    if (
      row.type !== 'Article' &&
      row.type !== 'Blog' &&
      row.type !== 'Podcast' &&
      row.type !== 'Reel' &&
      row.type !== 'Media'
    ) {
      return;
    }

    setActionToast(null);
    setDuplicatingId(row.id);

    const cacheType = adminContentTypeToQueryParam(row.type);
    if (cacheType) {
      invalidateMyStoriesListCache(cacheType);
    }

    try {
      if (row.type === 'Media') {
        const sourceId = row.id?.trim() || '';
        const item = sourceId ? getStoredMediaItem(sourceId) : null;
        if (!item) {
          setActionToast({
            type: 'error',
            message: 'Failed to duplicate story. Please try again.',
          });
          return;
        }
        const copyTitle = `Copy of ${item.title.trim() || 'Media'}`.slice(0, 200);
        saveStoredMediaItem({
          ...item,
          id: undefined,
          title: copyTitle,
          status: 'Draft',
        });
        setActionToast({
          type: 'success',
          message: `Draft copy created for “${copyTitle}”.`,
        });
        loadMedia();
        return;
      }
      if (row.type === 'Reel') {
        const sourceId = row.id?.trim() || '';
        if (!sourceId) {
          setActionToast({
            type: 'error',
            message: 'Failed to duplicate story. Please try again.',
          });
          return;
        }

        const reel = await fetchReel(sourceId);
        if (!reel) {
          throw new Error('Failed to load reel for duplicate.');
        }

        const copyTitle = `Copy of ${String(reel.title ?? row.title).trim() || 'Reel'}`;
        const tags = parseTagNamesFromApi({
          tag_name:
            typeof reel.tag_name === 'string' ? reel.tag_name : undefined,
          tags: reel.tags ?? undefined,
        });
        const payload: PostReelPayload = {
          title: copyTitle.slice(0, 200),
          status: 'DRAFT',
        };
        if (typeof reel.description === 'string' && reel.description.trim()) {
          payload.description = reel.description.trim();
        }
        if (
          typeof reel.long_description === 'string' &&
          reel.long_description.trim()
        ) {
          payload.long_description = reel.long_description.trim();
        }
        if (typeof reel.category_name === 'string' && reel.category_name.trim()) {
          payload.category_name = reel.category_name.trim();
        }
        if (tags.length) payload.tags = tags;
        if (typeof reel.thumbnail_url === 'string' && reel.thumbnail_url.trim()) {
          payload.thumbnail_url = reel.thumbnail_url.trim();
        }
        if (typeof reel.video_url === 'string' && reel.video_url.trim()) {
          payload.video_url = reel.video_url.trim();
          const source = String(reel.video_source ?? '').toUpperCase();
          payload.video_source = source === 'URL' ? 'URL' : 'UPLOAD';
        }
        if (typeof reel.creator_name === 'string' && reel.creator_name.trim()) {
          payload.creator_name = reel.creator_name.trim();
        }
        if (typeof reel.creator_type === 'string' && reel.creator_type.trim()) {
          payload.creator_type = reel.creator_type.trim();
        }
        if (
          typeof reel.creator_location === 'string' &&
          reel.creator_location.trim()
        ) {
          payload.creator_location = reel.creator_location.trim();
        }
        if (
          typeof reel.creator_profile_image_url === 'string' &&
          reel.creator_profile_image_url.trim()
        ) {
          payload.creator_image_url = reel.creator_profile_image_url.trim();
        }
        if (typeof reel.state_code === 'string' && reel.state_code.trim()) {
          payload.state_code = reel.state_code.trim();
        }
        if (typeof reel.district_code === 'string' && reel.district_code.trim()) {
          payload.district_code = reel.district_code.trim();
        }

        await postReel(payload);
        setActionToast({
          type: 'success',
          message: `Draft copy created for “${copyTitle}”.`,
        });
        invalidateMyStoriesListCache('reel');
        try {
          await loadReels({ bypassCache: true });
        } catch {
          // Keep the success toast even if the list refresh fails.
        }
        return;
      }

      if (row.type === 'Article') {
        const sourceId =
          row.id?.trim() ||
          (row.articleId != null ? String(row.articleId) : '');
        if (!sourceId) {
          setActionToast({
            type: 'error',
            message: 'Failed to duplicate story. Please try again.',
          });
          return;
        }

        const article = await getArticle(sourceId);
        const payload = mapArticleApiToCreatePayload(article, {
          articleStatus: 4,
          useTodayPostedDate: true,
          isDuplicate: true,
        });
        await createArticle(payload);
        setActionToast({
          type: 'success',
          message: `Draft copy created for “${payload.article_title}”.`,
        });
        invalidateMyStoriesListCache('article');
        await loadArticles({ bypassCache: true });
        return;
      }

      if (row.type === 'Podcast') {
        const sourceId = row.podcastId?.trim() || row.id?.trim() || '';
        if (!sourceId) {
          setActionToast({
            type: 'error',
            message: 'Failed to duplicate story. Please try again.',
          });
          return;
        }

        const item = await fetchPodcastAdminItem(sourceId);
        const input = item
          ? mapPodcastItemToDuplicateFormInput(item, {
              authorName: user?.name,
            })
          : null;
        if (!input) {
          throw new Error('Failed to load podcast for duplicate.');
        }

        await savePodcastFromForm(input);
        setActionToast({
          type: 'success',
          message: `Draft copy created for “${input.title}”.`,
        });
        invalidateMyStoriesListCache('podcast');
        try {
          await loadPodcasts({ bypassCache: true });
        } catch {
          // Keep the success toast even if the list refresh fails.
        }
        return;
      }

      const raw = row.id?.trim() ?? '';
      const blogId = raw.startsWith('written-')
        ? raw.slice('written-'.length)
        : raw;
      if (!blogId) {
        setActionToast({
          type: 'error',
          message: 'Failed to duplicate story. Please try again.',
        });
        return;
      }

      const details = await fetchWrittenStoryDetails(blogId);
      if (!details?.blog) {
        throw new Error('Failed to load written story for duplicate.');
      }

      const payload = mapBlogApiToCreatePayload(details.blog, {
        blogStatus: BLOG_MODERATION_STATUS.draft,
        useTodayPostedDate: true,
        isDuplicate: true,
      });
      await postBlog(payload);
      setActionToast({
        type: 'success',
        message: `Draft copy created for “${payload.blog_title}”.`,
      });
      invalidateMyStoriesListCache('written');
      try {
        await loadBlogs({ bypassCache: true });
      } catch {
        // Keep the success toast even if the list refresh fails.
      }
    } catch {
      setActionToast({
        type: 'error',
        message: 'Failed to duplicate story. Please try again.',
      });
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
    markListFiltersChanged();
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
        replaceBrowserSearchParams((params) => {
          if (typeParam) {
            params.set('type', typeParam);
          } else {
            params.delete('type');
          }
        });
        setCurrentPage(1);
      }
      setOpenFilter(null);
      return;
    }

    markListFiltersChanged();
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
          <ReturnNavLink
            href={SUCCESS_STORIES_HOME_HREF}
            className="ux4g-text-primary"
          >
            Success Stories
          </ReturnNavLink>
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
                optionLabels={{ Reel: "Reels" }}
                selected={filters.contentType}
                selectionMode="single"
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

          {actionToast ? (
            <Toast
              message={actionToast.message}
              type={actionToast.type}
              duration={3000}
              onClose={() => setActionToast(null)}
            />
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
            onEditRow={handleEditRow}
          />
        </div>
      </div>
    </div>
  );
}
