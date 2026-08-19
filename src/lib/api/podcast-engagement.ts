'use client';

import {
  PODCAST_AJAX_ACTIONS,
  PODCAST_REST,
  buildPodcastRestUrl,
  resolvePodcastApiBase,
  unwrapPodcastPayload,
} from '@/lib/api/podcast-config';
import { readAuthToken } from '@/lib/auth-token';

export type PodcastNonces = {
  commentNonce?: string;
  viewNonce?: string;
};

const nonceCache = new Map<string, PodcastNonces>();

function cacheKey(slug: string, postId?: string | number): string {
  return `${slug}:${postId ?? ''}`;
}

function extractNoncesFromRecord(record: Record<string, unknown>): PodcastNonces {
  const pick = (...keys: string[]): string | undefined => {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return undefined;
  };

  return {
    commentNonce: pick(
      'comment_nonce',
      '_ajax_nonce',
      'comments_nonce',
      'mybpm_comment_nonce',
    ),
    viewNonce: pick('view_nonce', 'views_nonce', 'mybpm_view_nonce'),
  };
}

function extractNoncesFromHtml(html: string): PodcastNonces {
  const commentNonce =
    html.match(/comment(?:s)?[_-]?nonce["'\s:=]+["']([a-z0-9]+)/i)?.[1] ??
    html.match(/name="_ajax_nonce"\s+value="([^"]+)"/i)?.[1];
  const viewNonce =
    html.match(/view(?:s)?[_-]?nonce["'\s:=]+["']([a-z0-9]+)/i)?.[1] ??
    html.match(/mybpm_view_nonce["'\s:=]+["']([a-z0-9]+)/i)?.[1];

  return {
    commentNonce: commentNonce?.trim(),
    viewNonce: viewNonce?.trim(),
  };
}

export async function fetchPodcastNonces(
  slug: string,
  postId?: string | number,
): Promise<PodcastNonces> {
  const key = cacheKey(slug, postId);
  const cached = nonceCache.get(key);
  if (cached) return cached;

  let nonces: PodcastNonces = {};

  try {
    const seoUrl = buildPodcastRestUrl(PODCAST_REST.getPodcastSeo, {
      podcast_id: slug,
    });
    const seoRes = await fetch(seoUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (seoRes.ok) {
      const payload = await seoRes.json();
      const item = unwrapPodcastPayload(payload);
      if (item && typeof item === 'object') {
        nonces = {
          ...nonces,
          ...extractNoncesFromRecord(item as Record<string, unknown>),
        };
      }
      if (payload && typeof payload === 'object') {
        nonces = {
          ...nonces,
          ...extractNoncesFromRecord(payload as Record<string, unknown>),
        };
      }
    }
  } catch {
    // fall through to HTML scrape
  }

  if (!nonces.commentNonce || !nonces.viewNonce) {
    try {
      const base = resolvePodcastApiBase();
      const pageRes = await fetch(`${base}/podcasts/${encodeURIComponent(slug)}`, {
        cache: 'no-store',
        headers: { Accept: 'text/html,*/*' },
      });
      if (pageRes.ok) {
        const html = await pageRes.text();
        nonces = { ...nonces, ...extractNoncesFromHtml(html) };
      }
    } catch {
      // optional bootstrap
    }
  }

  nonceCache.set(key, nonces);
  return nonces;
}

export async function loadPodcastComments(options: {
  postId: string | number;
  page?: number;
  sort?: 'oldest' | 'newest';
}): Promise<string> {
  const body = new URLSearchParams({
    action: PODCAST_AJAX_ACTIONS.loadComments,
    post_id: String(options.postId),
    page: String(options.page ?? 1),
    sort: options.sort ?? 'newest',
  });

  const response = await fetch(
    `${resolvePodcastApiBase()}${PODCAST_REST.loadMoreAjax}`,
    {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html,*/*',
      },
      body,
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to load comments (${response.status})`);
  }

  return response.text();
}

export async function submitPodcastComment(options: {
  postId: string | number;
  comment: string;
  nonce: string;
  token?: string;
}): Promise<unknown> {
  const token = readAuthToken(options.token);
  if (!token) {
    throw new Error('Sign in to post a comment.');
  }

  const body = new URLSearchParams({
    action: PODCAST_AJAX_ACTIONS.submitComment,
    comment: options.comment.trim().slice(0, 200),
    post_id: String(options.postId),
    _ajax_nonce: options.nonce,
    token,
  });

  const response = await fetch(
    `${resolvePodcastApiBase()}${PODCAST_REST.loadMoreAjax}`,
    {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body,
    },
  );

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload &&
      typeof payload === 'object' &&
      typeof (payload as { message?: unknown }).message === 'string'
        ? (payload as { message: string }).message
        : `Comment failed (${response.status})`;
    throw new Error(message);
  }

  return payload;
}

export async function incrementPodcastViews(options: {
  postSlug: string;
  nonce: string;
  token?: string;
}): Promise<string> {
  const token = readAuthToken(options.token);
  if (!token) return '';

  const body = new URLSearchParams({
    action: PODCAST_AJAX_ACTIONS.incrementViews,
    post_slug: options.postSlug,
    _ajax_nonce: options.nonce,
    token,
  });

  const response = await fetch(
    `${resolvePodcastApiBase()}${PODCAST_REST.loadMoreAjax}`,
    {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/plain,*/*',
      },
      body,
    },
  );

  if (!response.ok) return '';
  return response.text();
}

export function parseCommentItemsFromHtml(html: string): string[] {
  const items: string[] = [];
  for (const match of html.matchAll(
    /<div class="comment(?:-content|_text)?"[^>]*>([\s\S]*?)<\/div>/gi,
  )) {
    const text = match[1]?.replace(/<[^>]+>/g, '').trim();
    if (text) items.push(text);
  }
  if (items.length) return items;
  const stripped = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return stripped ? [stripped] : [];
}
