import { act, renderHook, waitFor } from '@testing-library/react';

import {
  fetchReelEngagement,
  recordReelView,
  type ReelEngagement,
} from '@/lib/api/reels';

import { parseReelCountDisplay, useReelEngagement } from './useReelEngagement';

jest.mock('@/lib/api/reels', () => ({
  fetchReelEngagement: jest.fn(),
  recordReelView: jest.fn(),
}));

const fetchEngagementMock = jest.mocked(fetchReelEngagement);
const recordViewMock = jest.mocked(recordReelView);

describe('parseReelCountDisplay', () => {
  it.each([
    [undefined, 0],
    ['—', 0],
    [' 1,234 ', 1234],
    ['1.5K', 1500],
    ['2M views', 2_000_000],
    ['-8', 0],
  ])('parses %p as %i', (value, expected) => {
    expect(parseReelCountDisplay(value)).toBe(expected);
  });
});

describe('useReelEngagement', () => {
  beforeEach(() => {
    fetchEngagementMock.mockReset();
    recordViewMock.mockReset();
  });

  it('uses initial display counts and skips requests when disabled', () => {
    const { result } = renderHook(() =>
      useReelEngagement({
        reelId: 'draft',
        enabled: false,
        recordView: true,
        initialLikes: '1.2K',
        initialViews: '20',
      }),
    );

    expect(result.current).toMatchObject({
      enabled: false,
      likeCount: 1200,
      viewCount: 20,
      likedByMe: false,
      likeReady: true,
    });
    act(() => {
      result.current.recordPlayView();
    });
    expect(fetchEngagementMock).not.toHaveBeenCalled();
    expect(recordViewMock).not.toHaveBeenCalled();
    expect(result.current.likeCount).toBe(1200);
  });

  it('loads live counts without lowering the initial view count', async () => {
    fetchEngagementMock.mockResolvedValue({
      reel_id: 'reel-1',
      like_count: 7,
      view_count: 4,
      liked_by_me: true,
    });
    const { result } = renderHook(() =>
      useReelEngagement({
        reelId: 'reel-1',
        enabled: true,
        recordView: true,
        initialLikes: '2',
        initialViews: '10',
      }),
    );

    expect(result.current.likeReady).toBe(false);
    await waitFor(() => expect(result.current.likeReady).toBe(true));
    expect(fetchEngagementMock).toHaveBeenCalledWith('reel-1');
    expect(result.current).toMatchObject({
      likeCount: 7,
      viewCount: 10,
      likedByMe: true,
    });
  });

  it('keeps initial counts after request failure and resolves readiness', async () => {
    fetchEngagementMock.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() =>
      useReelEngagement({
        reelId: 'reel-2',
        enabled: true,
        recordView: true,
        initialLikes: '5',
        initialViews: '6',
      }),
    );

    await waitFor(() => expect(result.current.likeReady).toBe(true));
    expect(result.current).toMatchObject({ likeCount: 5, viewCount: 6 });
  });

  it('applies optimistic engagement and ignores a late initial response', async () => {
    let resolveFetch!: (value: ReelEngagement) => void;
    fetchEngagementMock.mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    const { result } = renderHook(() =>
      useReelEngagement({
        reelId: 'reel-3',
        enabled: true,
        recordView: false,
        initialLikes: '2',
      }),
    );

    act(() => {
      result.current.onEngagementChange({ likedByMe: true });
    });
    expect(result.current).toMatchObject({
      likeCount: 3,
      likedByMe: true,
      likeReady: true,
    });

    await act(async () => {
      resolveFetch({
        reel_id: 'reel-3',
        like_count: 80,
        view_count: 90,
        liked_by_me: false,
      });
    });
    expect(result.current).toMatchObject({
      likeCount: 3,
      viewCount: 0,
      likedByMe: true,
    });
  });

  it('uses server view counts when available and increments when omitted', async () => {
    fetchEngagementMock.mockResolvedValue({
      reel_id: 'reel-4',
      like_count: 0,
      view_count: 3,
      liked_by_me: false,
    });
    recordViewMock
      .mockResolvedValueOnce({ reel_id: 'reel-4', view_count: 8 })
      .mockResolvedValueOnce({ reel_id: 'reel-4' });
    const { result } = renderHook(() =>
      useReelEngagement({
        reelId: 'reel-4',
        enabled: true,
        recordView: true,
        initialViews: '4',
      }),
    );
    await waitFor(() => expect(result.current.likeReady).toBe(true));

    await act(async () => {
      result.current.recordPlayView();
    });
    expect(recordViewMock).toHaveBeenCalledWith('reel-4');
    expect(result.current.viewCount).toBe(8);

    await act(async () => {
      result.current.recordPlayView();
    });
    expect(result.current.viewCount).toBe(9);
  });

  it('clamps implausible unlike counts and does not decrement below zero', () => {
    const { result } = renderHook(() =>
      useReelEngagement({
        reelId: '',
        enabled: true,
        recordView: false,
        initialLikes: '0',
      }),
    );

    act(() => {
      result.current.onEngagementChange({
        likedByMe: false,
        likeCount: 0,
      });
    });
    expect(result.current.likeCount).toBe(0);
  });
});
