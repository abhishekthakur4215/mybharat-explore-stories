'use client';

import { useEffect, useRef, useState } from 'react';

import type { DetailShareEngagementChange } from '@/components/detail/shared/DetailShareBar';
import { fetchReelEngagement, recordReelView } from '@/lib/api/reels';

/** Best-effort parse of formatted counts ("15", "1.5K", "—") back to a number. */
export function parseReelCountDisplay(value: string | undefined): number {
  if (!value) return 0;
  const lower = value.trim().toLowerCase().replace(/,/g, '');
  const match = lower.match(/^([\d.]+)\s*([km])?/);
  if (!match) return 0;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return 0;
  if (match[2] === 'k') return Math.round(base * 1000);
  if (match[2] === 'm') return Math.round(base * 1_000_000);
  return Math.max(0, Math.trunc(base));
}

function viewStorageKey(reelId: string): string {
  return `reel-viewed:${reelId}`;
}

function hasRecordedViewThisSession(reelId: string): boolean {
  try {
    return window.sessionStorage.getItem(viewStorageKey(reelId)) === '1';
  } catch {
    return false;
  }
}

function markViewRecorded(reelId: string) {
  try {
    window.sessionStorage.setItem(viewStorageKey(reelId), '1');
  } catch {
    // ignore quota / privacy mode
  }
}

export type ReelEngagementState = {
  /** False for static demo reels / unpublished reels opened from management. */
  enabled: boolean;
  likeCount: number;
  viewCount: number;
  likedByMe: boolean;
  /** False until engagement resolves (avoids an Unlike → Liked flash). */
  likeReady: boolean;
  onEngagementChange: (next: DetailShareEngagementChange) => void;
};

/**
 * Reel detail engagement: records one view per browser session (skipped when
 * previewing from management), then loads live counts + liked_by_me.
 */
export function useReelEngagement(options: {
  reelId: string;
  enabled: boolean;
  recordView: boolean;
  initialLikes?: string;
  initialViews?: string;
}): ReelEngagementState {
  const { reelId, enabled, recordView } = options;
  const [likeCount, setLikeCount] = useState(() =>
    parseReelCountDisplay(options.initialLikes),
  );
  const [viewCount, setViewCount] = useState(() =>
    parseReelCountDisplay(options.initialViews),
  );
  const [likedByMe, setLikedByMe] = useState(false);
  const [engagementLoaded, setEngagementLoaded] = useState(false);
  const live = enabled && Boolean(reelId);
  /** Survives StrictMode remounts so dev double-invoke does not count +2. */
  const viewRecordedForIdRef = useRef<string | null>(null);
  const userEngagedRef = useRef(false);

  // State is not reset on reelId change: the detail bridge unmounts this view
  // while it loads a different reel, so each reel gets a fresh hook instance.
  useEffect(() => {
    if (!live) return;
    let cancelled = false;

    void (async () => {
      if (
        recordView &&
        viewRecordedForIdRef.current !== reelId &&
        !hasRecordedViewThisSession(reelId)
      ) {
        viewRecordedForIdRef.current = reelId;
        try {
          const recorded = await recordReelView(reelId);
          markViewRecorded(reelId);
          if (!cancelled && typeof recorded.view_count === 'number') {
            const views = recorded.view_count;
            setViewCount((prev) => Math.max(prev, views));
          }
        } catch {
          viewRecordedForIdRef.current = null;
        }
      }

      try {
        const engagement = await fetchReelEngagement(reelId);
        if (cancelled || userEngagedRef.current) return;
        if (typeof engagement.like_count === 'number') {
          setLikeCount(engagement.like_count);
        }
        if (typeof engagement.view_count === 'number') {
          const views = engagement.view_count;
          setViewCount((prev) => Math.max(prev, views));
        }
        setLikedByMe(Boolean(engagement.liked_by_me));
      } catch {
        // keep the counts from the reel payload
      } finally {
        if (!cancelled) setEngagementLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [live, recordView, reelId]);

  const onEngagementChange = (next: DetailShareEngagementChange) => {
    userEngagedRef.current = true;
    setEngagementLoaded(true);
    setLikedByMe(next.likedByMe);
    setLikeCount((prev) => {
      const optimistic = next.likedByMe ? prev + 1 : Math.max(0, prev - 1);
      if (typeof next.likeCount !== 'number') return optimistic;
      const serverCount = Math.max(0, Math.trunc(next.likeCount));
      // Ignore an implausible `0` on unlike when the API omits the real count.
      if (!next.likedByMe && serverCount === 0 && optimistic > 0) {
        return optimistic;
      }
      return serverCount;
    });
    if (typeof next.viewCount === 'number') {
      const views = Math.max(0, Math.trunc(next.viewCount));
      setViewCount((prev) => Math.max(prev, views));
    }
  };

  return {
    enabled: live,
    likeCount,
    viewCount,
    likedByMe,
    likeReady: !live || engagementLoaded,
    onEngagementChange,
  };
}
