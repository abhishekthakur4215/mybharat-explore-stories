'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';

import {
  EMPTY_JOURNEY_FILTERS,
  countActiveJourneyFilterSections,
  hasActiveJourneyFilters,
  type JourneyFiltersState,
} from '@/data/journey-filters';
import {
  JOURNEY_STORIES,
  JOURNEY_TABS,
  JOURNEYS_CONTENT,
  isJourneyTabKey,
  type JourneyItem,
  type JourneyTabKey,
} from '@/data/journeys';
import type { CommunityMoment } from '@/data/moments';
import { useSectionInView } from '@/hooks/useSectionInView';
import { readAuthToken } from '@/lib/auth-token';
import {
  loadJourneyArticlePage,
  loadJourneyBlogPage,
  loadJourneyPodcastPage,
  loadJourneyReelPage,
} from '@/lib/api/landing-sections';
import {
  filterBlogStories,
  filterJourneyItems,
} from '@/lib/filters/apply-journey-filters';
import type { BlogStoryCard } from '@/types/blog';

import { JourneyGalleryCard } from './JourneyGalleryCard';
import { JourneyPodcastCard } from './JourneyPodcastCard';
import { JOURNEY_TAB_ICONS, FilterIcon } from './JourneyTabIcons';
import { JourneyVideoCard } from './JourneyVideoCard';
import { JourneyWrittenCard } from './JourneyWrittenCard';
import { JourneysFilterPanel } from './JourneysFilterPanel';
import { JourneysPagination } from './JourneysPagination';
import { MomentReelCard } from '../moments/MomentReelCard';
import styles from './journeys.module.css';

const MOBILE_BREAKPOINT = 767;
const DESKTOP_PAGE_SIZE = 4;
const MOBILE_WRITTEN_PAGE_SIZE = 2;
/** Reels tab has its own "Showing" options (3-column grid) and always opens at 6. */
const REEL_PAGE_SIZE_OPTIONS: readonly number[] = [3, 6, 12, 18];
const REEL_DEFAULT_PAGE_SIZE = 6;
/** Photo Gallery tab has its own "Showing" options (4-column grid) and opens at 8 (2 rows). */
const GALLERY_PAGE_SIZE_OPTIONS: readonly number[] = [4, 8, 12, 16];
const GALLERY_DEFAULT_PAGE_SIZE = 8;

type FetchableJourneyTab = 'written' | 'articles' | 'podcasts' | 'reels';
type TabLoadStatus = 'idle' | 'loading' | 'loaded';

function isFetchableJourneyTab(
  tab: JourneyTabKey | string | null | undefined,
): tab is FetchableJourneyTab {
  return (
    tab === 'written' ||
    tab === 'articles' ||
    tab === 'podcasts' ||
    tab === 'reels'
  );
}

const GRID_CLASS: Record<Exclude<JourneyTabKey, 'reels'>, string> = {
  written: styles.cardsGrid,
  articles: styles.cardsGrid,
  videos: styles.cardsGrid,
  gallery: styles.galleryGrid,
  podcasts: styles.podcastsList,
};

function readTabFromUrl(): JourneyTabKey | null {
  if (typeof window === 'undefined') return null;

  const queryTab = new URLSearchParams(window.location.search).get('tab');
  if (isJourneyTabKey(queryTab)) return queryTab;

  const hash = window.location.hash.replace(/^#/, '');
  const queryInHash = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
  const hashTab = new URLSearchParams(queryInHash).get('tab');
  if (isJourneyTabKey(hashTab)) return hashTab;

  return null;
}

export type JourneysHeading = {
  titlePrefix: string;
  titleHighlight: string;
  subtitle: string;
  titleClassName?: string;
  titleHighlightClassName?: string;
};

type JourneyEmptyKind = 'blogs' | 'articles' | 'podcasts' | 'reels' | 'stories';

function journeyLoadingCopy(tab: JourneyTabKey): string {
  switch (tab) {
    case 'articles':
      return 'Fetching article…';
    case 'podcasts':
      return 'Fetching podcasts…';
    case 'reels':
      return 'Fetching reels…';
    case 'written':
    default:
      return 'Fetching stories…';
  }
}

function journeyEmptyCopy(kind: JourneyEmptyKind, filtersActive: boolean): string {
  if (filtersActive) {
    switch (kind) {
      case 'blogs':
        return 'No blogs match the selected filters.';
      case 'articles':
        return 'No articles match the selected filters.';
      case 'podcasts':
        return 'No podcasts match the selected filters.';
      case 'reels':
        return 'No reels match the selected filters.';
      default:
        return 'No stories match the selected filters.';
    }
  }

  switch (kind) {
    case 'blogs':
      return 'No blogs to show yet.';
    case 'articles':
      return 'No articles to show yet.';
    case 'podcasts':
      return 'No podcasts to show yet.';
    case 'reels':
      return 'No reels to show yet.';
    default:
      return 'No stories to show yet.';
  }
}

export type JourneysExplorerProps = {
  embedded?: boolean;
  defaultTab?: JourneyTabKey;
  sectionId?: string;
  heading?: JourneysHeading;
  writtenStories?: BlogStoryCard[];
  /** Published articles for the Article tab. */
  articleStories?: BlogStoryCard[];
  /** Live podcasts (same source as Podcasts of Young India). Falls back to static. */
  podcastStories?: JourneyItem[];
  /** True while the landing catalog is still fetching. */
  isLoading?: boolean;
  /** Fetch the active tab when the section nears the viewport; other tabs load on click. */
  lazy?: boolean;
  /** Optional word cap for article/blog teasers on the homepage. */
  descriptionMaxWords?: number;
  /** Initial page size override for standalone Explore pages. */
  defaultPageSize?: number;
};

export function JourneysExplorer({
  embedded = false,
  defaultTab = 'articles',
  sectionId = 'journeys-section',
  heading,
  writtenStories = [],
  articleStories = [],
  podcastStories,
  isLoading = false,
  lazy = false,
  descriptionMaxWords,
  defaultPageSize,
}: JourneysExplorerProps) {
  const { ref, hasBeenVisible } = useSectionInView({
    sectionId,
    enabled: lazy,
  });
  const [activeTab, setActiveTab] = useState<JourneyTabKey>(defaultTab);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(
    defaultPageSize ?? DESKTOP_PAGE_SIZE,
  );
  const [reelPageSize, setReelPageSize] = useState(REEL_DEFAULT_PAGE_SIZE);
  const [galleryPageSize, setGalleryPageSize] = useState(GALLERY_DEFAULT_PAGE_SIZE);
  /** Reel playing inline in the Reels grid (one at a time). */
  const [playingReelId, setPlayingReelId] = useState<string | null>(null);
  /** Page size for the visible tab: Reels (3-col) and Gallery (4-col) use their own defaults. */
  const activePageSize =
    activeTab === 'reels'
      ? reelPageSize
      : activeTab === 'gallery'
        ? galleryPageSize
        : pageSize;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [appliedFilters, setAppliedFilters] =
    useState<JourneyFiltersState>(EMPTY_JOURNEY_FILTERS);
  const [lazyWrittenStories, setLazyWrittenStories] = useState<BlogStoryCard[]>([]);
  const [lazyArticleStories, setLazyArticleStories] = useState<BlogStoryCard[]>([]);
  const [lazyPodcastStories, setLazyPodcastStories] = useState<JourneyItem[]>([]);
  const [lazyReelMoments, setLazyReelMoments] = useState<CommunityMoment[]>([]);
  const [blogTotal, setBlogTotal] = useState(0);
  const [articleTotal, setArticleTotal] = useState(0);
  const [podcastTotal, setPodcastTotal] = useState(0);
  const [reelTotal, setReelTotal] = useState(0);
  const [tabStatus, setTabStatus] = useState<
    Partial<Record<FetchableJourneyTab, TabLoadStatus>>
  >({});

  useEffect(() => {
    const media = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`);
    const syncMobile = () => {
      // Default written tab to 2 cards on mobile; keep desktop at 4.
      // User can still change via the pagination dropdown.
      if (media.matches) {
        setPageSize((current) =>
          current === DESKTOP_PAGE_SIZE ? MOBILE_WRITTEN_PAGE_SIZE : current,
        );
      } else {
        setPageSize((current) =>
          current === MOBILE_WRITTEN_PAGE_SIZE ? DESKTOP_PAGE_SIZE : current,
        );
      }
      setCurrentPage(1);
    };

    syncMobile();
    media.addEventListener('change', syncMobile);
    return () => media.removeEventListener('change', syncMobile);
  }, []);

  useEffect(() => {
    const applyTabFromUrl = () => {
      const tab = readTabFromUrl();
      if (!tab) return;
      setActiveTab(tab);
      setCurrentPage(1);
      if (tab === 'reels') setReelPageSize(REEL_DEFAULT_PAGE_SIZE);
      if (tab === 'gallery') setGalleryPageSize(GALLERY_DEFAULT_PAGE_SIZE);
    };

    applyTabFromUrl();

    const onCustomTab = (event: Event) => {
      const tab = (event as CustomEvent<string>).detail;
      if (!isJourneyTabKey(tab)) return;
      setActiveTab(tab);
      setCurrentPage(1);
      if (tab === 'reels') setReelPageSize(REEL_DEFAULT_PAGE_SIZE);
      if (tab === 'gallery') setGalleryPageSize(GALLERY_DEFAULT_PAGE_SIZE);
    };

    window.addEventListener('popstate', applyTabFromUrl);
    window.addEventListener('hashchange', applyTabFromUrl);
    window.addEventListener('journeys:set-tab', onCustomTab);
    return () => {
      window.removeEventListener('popstate', applyTabFromUrl);
      window.removeEventListener('hashchange', applyTabFromUrl);
      window.removeEventListener('journeys:set-tab', onCustomTab);
    };
  }, []);

  useEffect(() => {
    if (!isFetchableJourneyTab(activeTab)) return;
    // Lazy landing: wait until the section is near the viewport.
    // Non-lazy explorers receive written/articles/podcasts via props — only reels hit ELK.
    if (lazy && !hasBeenVisible) return;
    if (!lazy && activeTab !== 'reels') return;

    const tab = activeTab;
    const page = currentPage;
    const limit = activePageSize;
    const listFilters = {
      dateFrom: appliedFilters.dateFrom,
      dateTo: appliedFilters.dateTo,
      states: appliedFilters.states,
      districts: appliedFilters.districts,
      categories: appliedFilters.categories,
    };
    let cancelled = false;
    setTabStatus((prev) => ({ ...prev, [tab]: 'loading' }));

    void (async () => {
      try {
        if (tab === 'written') {
          const result = await loadJourneyBlogPage(
            page,
            limit,
            listFilters,
            descriptionMaxWords,
          );
          if (cancelled) return;
          setLazyWrittenStories(result.items);
          setBlogTotal(result.total);
        } else if (tab === 'articles') {
          const result = await loadJourneyArticlePage(
            page,
            limit,
            listFilters,
            descriptionMaxWords,
          );
          if (cancelled) return;
          setLazyArticleStories(result.items);
          setArticleTotal(result.total);
        } else if (tab === 'podcasts') {
          const result = await loadJourneyPodcastPage(page, limit, listFilters);
          if (cancelled) return;
          setLazyPodcastStories(result.items);
          setPodcastTotal(result.total);
        } else {
          const result = await loadJourneyReelPage(page, limit, listFilters, {
            token: readAuthToken() || undefined,
          });
          if (cancelled) return;
          setLazyReelMoments(result.items);
          setReelTotal(result.total);
        }
      } finally {
        if (!cancelled) {
          setTabStatus((prev) => ({ ...prev, [tab]: 'loaded' }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    currentPage,
    hasBeenVisible,
    lazy,
    descriptionMaxWords,
    activePageSize,
    appliedFilters.dateFrom,
    appliedFilters.dateTo,
    appliedFilters.states,
    appliedFilters.districts,
    appliedFilters.categories,
  ]);

  const resolvedWrittenStories = lazy ? lazyWrittenStories : writtenStories;
  const resolvedArticleStories = lazy ? lazyArticleStories : articleStories;
  const resolvedPodcastStories = lazy ? lazyPodcastStories : podcastStories;
  const resolvedReelMoments = lazyReelMoments;
  const fetchableTabPending =
    isFetchableJourneyTab(activeTab) &&
    tabStatus[activeTab] !== 'loaded' &&
    (lazy || activeTab === 'reels');
  const tabIsLoading = lazy
    ? fetchableTabPending && hasBeenVisible
    : activeTab === 'reels'
      ? fetchableTabPending
      : isLoading;
  const awaitingFirstFetch =
    lazy && fetchableTabPending && !hasBeenVisible;

  const titlePrefix = heading?.titlePrefix ?? JOURNEYS_CONTENT.titlePrefix;
  const titleHighlight = heading?.titleHighlight ?? JOURNEYS_CONTENT.titleHighlight;
  const subtitle = heading?.subtitle ?? JOURNEYS_CONTENT.subtitle;
  const filtersActive = hasActiveJourneyFilters(appliedFilters);
  const filterCount = countActiveJourneyFilterSections(appliedFilters);
  // Fetchable tabs (written/articles/podcasts/reels) apply filters
  // (date + state/district/category) server-side via the list payload, so their
  // pagination uses the server total. Static tabs (videos/gallery) still filter
  // in the browser.
  const serverSideFilteredTab =
    (lazy && isFetchableJourneyTab(activeTab)) || activeTab === 'reels';

  const filteredWrittenStories = useMemo(
    () => filterBlogStories(resolvedWrittenStories, appliedFilters),
    [resolvedWrittenStories, appliedFilters],
  );

  const filteredArticleStories = useMemo(
    () => filterBlogStories(resolvedArticleStories, appliedFilters),
    [resolvedArticleStories, appliedFilters],
  );

  const podcastSource =
    resolvedPodcastStories && resolvedPodcastStories.length > 0
      ? resolvedPodcastStories
      : lazy || tabIsLoading
        ? []
        : JOURNEY_STORIES.podcasts;

  const filteredStaticStories = useMemo(() => {
    if (
      activeTab === 'written' ||
      activeTab === 'articles' ||
      activeTab === 'reels'
    ) {
      return [];
    }
    if (activeTab === 'podcasts') {
      return filterJourneyItems(podcastSource, appliedFilters);
    }
    return filterJourneyItems(JOURNEY_STORIES[activeTab], appliedFilters);
  }, [activeTab, appliedFilters, podcastSource]);

  const filteredReelMoments = resolvedReelMoments;

  // Reels always use server totals (`serverSideFilteredTab` is true when
  // `activeTab === 'reels'`), so the client-side branch never sees that tab.
  const totalItems = serverSideFilteredTab
    ? activeTab === 'written'
      ? blogTotal
      : activeTab === 'articles'
        ? articleTotal
        : activeTab === 'podcasts'
          ? podcastTotal
          : activeTab === 'reels'
            ? reelTotal
            : filteredStaticStories.length
    : activeTab === 'written'
      ? filteredWrittenStories.length
      : activeTab === 'articles'
        ? filteredArticleStories.length
        : filteredStaticStories.length;

  const paginatedWrittenStories = useMemo(() => {
    if (lazy) return filteredWrittenStories;
    const start = (currentPage - 1) * pageSize;
    return filteredWrittenStories.slice(start, start + pageSize);
  }, [lazy, filteredWrittenStories, currentPage, pageSize]);

  const paginatedArticleStories = useMemo(() => {
    if (lazy) return filteredArticleStories;
    const start = (currentPage - 1) * pageSize;
    return filteredArticleStories.slice(start, start + pageSize);
  }, [lazy, filteredArticleStories, currentPage, pageSize]);

  const paginatedStaticStories = useMemo(() => {
    if (lazy && activeTab === 'podcasts') return filteredStaticStories;
    const start = (currentPage - 1) * activePageSize;
    return filteredStaticStories.slice(start, start + activePageSize);
  }, [lazy, activeTab, filteredStaticStories, currentPage, activePageSize]);

  const currentTabHasItems =
    activeTab === 'written'
      ? paginatedWrittenStories.length > 0
      : activeTab === 'articles'
        ? paginatedArticleStories.length > 0
        : activeTab === 'reels'
          ? filteredReelMoments.length > 0
          : paginatedStaticStories.length > 0;

  const handleTabChange = (tab: JourneyTabKey) => {
    setActiveTab(tab);
    setCurrentPage(1);
    setPlayingReelId(null);
    // Reels always open at 6 per page; Photo Gallery always opens at 8 (2 rows of 4).
    if (tab === 'reels') setReelPageSize(REEL_DEFAULT_PAGE_SIZE);
    if (tab === 'gallery') setGalleryPageSize(GALLERY_DEFAULT_PAGE_SIZE);
  };

  const handleApplyFilters = (filters: JourneyFiltersState) => {
    setAppliedFilters(filters);
    setCurrentPage(1);
    setPlayingReelId(null);
  };

  const content = (
    <>
      <header className={styles.sectionHeader}>
        <h2
          id={`${sectionId}-heading`}
          className={
            heading?.titleClassName
              ? `ux4g-text ${heading.titleClassName}`
              : `ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.sectionTitle}`
          }
        >
          {titlePrefix}{' '}
          <span className={heading?.titleHighlightClassName ?? 'ux4g-text-primary'}>
            {titleHighlight}
          </span>
        </h2>
        <p
          className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.sectionSubtitle}`}
        >
          {subtitle}
        </p>
      </header>

      <div className={styles.tabsCard}>
        <div className={styles.tabsRow}>
          <div className={styles.tabsWrapper} role="tablist" aria-label="Story categories">
            {JOURNEY_TABS.map((tab) => {
              const TabIcon = JOURNEY_TAB_ICONS[tab.key];

              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  id={`${sectionId}-tab-${tab.key}`}
                  aria-selected={activeTab === tab.key}
                  aria-controls={`${sectionId}-tabpanel-${tab.key}`}
                  className={`${styles.tab} ${activeTab === tab.key ? styles.tabActive : ''}`}
                  onClick={() => handleTabChange(tab.key)}
                >
                  <span className={styles.tabIcon}>
                    <TabIcon />
                  </span>
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={`${styles.filterBtn} ${filtersActive ? styles.filterBtnActive : ''}`}
            aria-label="Open filters"
            aria-haspopup="dialog"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(true)}
          >
            <FilterIcon />
            {JOURNEYS_CONTENT.filtersLabel}
            {filterCount > 0 ? (
              <span className={styles.filterBadge}>{filterCount}</span>
            ) : null}
          </button>
        </div>

        <div
          id={`${sectionId}-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`${sectionId}-tab-${activeTab}`}
          aria-busy={tabIsLoading}
          className={
            activeTab === 'written' || activeTab === 'articles'
              ? styles.tabContent
              : activeTab === 'reels'
                ? `${styles.tabContent} ${styles.reelsGrid}`
                : `${styles.tabContent} ${GRID_CLASS[activeTab]}`
          }
        >
          {tabIsLoading ? (
            <p className={styles.emptyState} role="status" aria-live="polite">
              {journeyLoadingCopy(activeTab)}
            </p>
          ) : awaitingFirstFetch ? null : activeTab === 'reels' ? (
            filteredReelMoments.length > 0 ? (
              filteredReelMoments.map((moment) => (
                <MomentReelCard
                  key={moment.id}
                  moment={moment}
                  href={`/moments/${moment.id}`}
                  variant="compact"
                  isPlaying={playingReelId === moment.id}
                  onPlayingChange={(playing) =>
                    setPlayingReelId((current) =>
                      playing ? moment.id : current === moment.id ? null : current,
                    )
                  }
                />
              ))
            ) : (
              <p className={styles.emptyState}>
                {journeyEmptyCopy('reels', filtersActive)}
              </p>
            )
          ) : activeTab === 'written' ? (
            paginatedWrittenStories.length > 0 ? (
              <div className={styles.writtenGrid}>
                {paginatedWrittenStories.map((story, index) => (
                  <Fragment key={story.id}>
                    {index > 0 && index % 2 === 0 ? (
                      <hr className={styles.writtenGridDivider} />
                    ) : null}
                    <JourneyWrittenCard story={story} />
                  </Fragment>
                ))}
              </div>
            ) : (
              <p className={styles.emptyState}>
                {journeyEmptyCopy('blogs', filtersActive)}
              </p>
            )
          ) : activeTab === 'articles' ? (
            paginatedArticleStories.length > 0 ? (
              <div className={styles.writtenGrid}>
                {paginatedArticleStories.map((story, index) => (
                  <Fragment key={story.id}>
                    {index > 0 && index % 2 === 0 ? (
                      <hr className={styles.writtenGridDivider} />
                    ) : null}
                    <JourneyWrittenCard story={story} />
                  </Fragment>
                ))}
              </div>
            ) : (
              <p className={styles.emptyState}>
                {journeyEmptyCopy('articles', filtersActive)}
              </p>
            )
          ) : paginatedStaticStories.length > 0 ? (
            paginatedStaticStories.map((story) => {
              switch (activeTab) {
                case 'gallery':
                  return <JourneyGalleryCard key={story.id} story={story} />;
                case 'podcasts':
                  return <JourneyPodcastCard key={story.id} story={story} />;
                case 'videos':
                  return <JourneyVideoCard key={story.id} story={story} />;
                default:
                  return null;
              }
            })
          ) : (
            <p className={styles.emptyState}>
              {journeyEmptyCopy(
                activeTab === 'podcasts' ? 'podcasts' : 'stories',
                filtersActive,
              )}
            </p>
          )}
        </div>

        {!awaitingFirstFetch &&
        currentTabHasItems &&
        totalItems > 0 ? (
          <JourneysPagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={activePageSize}
            pageSizeOptions={
              activeTab === 'reels'
                ? REEL_PAGE_SIZE_OPTIONS
                : activeTab === 'gallery'
                  ? GALLERY_PAGE_SIZE_OPTIONS
                  : undefined
            }
            onPageChange={(page) => {
              setCurrentPage(page);
              setPlayingReelId(null);
            }}
            onPageSizeChange={(size) => {
              if (activeTab === 'reels') setReelPageSize(size);
              else if (activeTab === 'gallery') setGalleryPageSize(size);
              else setPageSize(size);
              setCurrentPage(1);
              setPlayingReelId(null);
            }}
          />
        ) : null}
      </div>

      <JourneysFilterPanel
        open={filtersOpen}
        appliedFilters={appliedFilters}
        onClose={() => setFiltersOpen(false)}
        onApply={handleApplyFilters}
      />
    </>
  );

  if (embedded) {
    return (
      <section
        ref={ref}
        id={sectionId}
        className={styles.embedded}
        aria-labelledby={`${sectionId}-heading`}
      >
        {content}
      </section>
    );
  }

  return (
    <section
      ref={ref}
      id={sectionId}
      className={`ux4g-container-fluid ${styles.section}`}
      aria-labelledby={`${sectionId}-heading`}
    >
      <div className={`ux4g-container-fluid ${styles.container}`}>{content}</div>
    </section>
  );
}
