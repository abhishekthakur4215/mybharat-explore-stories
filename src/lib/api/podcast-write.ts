'use client';

import {
  PODCAST_MODERATION_STATUS,
  PODCAST_REST,
  type PodcastModerationStatusCode,
  buildPodcastRestUrl,
  isPodcastChangeStatusFailed,
  toPodcastChangeStatusWire,
} from '@/lib/api/podcast-config';
import { writePodcastMetaCache } from '@/lib/admin/podcast-meta-cache';
import { podcastAuthHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import { todayIstIsoDate } from '@/lib/datetime/ist';
import { stripHtmlImages } from '@/lib/editor/prepareIncomingEditorHtml';
import { firstString } from '@/lib/strings';
import type { PodcastApiGuest, PodcastApiItem } from '@/types/podcast';

export type CreatePodcastPayload = {
  title?: string;
  description?: string;
  short_description?: string;
  video_type?: 'link' | 'file';
  video_link?: string;
  video_file?: string;
  thumbnail?: string;
  publish_date?: string;
  show_publish_time?: number;
  views_toggle?: number;
  comments_toggle?: number;
  interviewer_toggle?: number;
  interviewer_name?: string;
  interviewer_designation?: string;
  guest_toggle?: number;
  guests?: Array<{
    name?: string;
    designation?: string;
    intro?: string;
    thumb?: string;
  }>;
  categories?: string[];
};

export type UpdatePodcastPayload = CreatePodcastPayload & {
  post_id: string;
};

export type PodcastSaveMode = 'draft' | 'submit';

type PresignedUploadResponse = {
  upload_url?: string;
  file_url?: string;
  success?: boolean;
  status_code?: number;
  message?: string;
};

function readToken(explicit?: string): string {
  const token = readAuthToken(explicit);
  if (!token) {
    throw new Error(
      'Podcast token is missing. Please sign in again so cookie `token` is available.',
    );
  }
  return token;
}

function extractApiMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const root = payload as Record<string, unknown>;
  for (const key of ['message', 'error'] as const) {
    const value = root[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return fallback;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function idCandidate(value: unknown): string | number | undefined {
  if (typeof value === 'string' || typeof value === 'number') return value;
  return undefined;
}

export function extractPodcastPostId(payload: unknown): string {
  const roots: unknown[] = [payload];
  const rec = asRecord(payload);
  if (rec) {
    roots.push(rec.data, rec.podcast, rec.result);
    const data = asRecord(rec.data);
    if (data) roots.push(data.podcast, data.post);
  }

  for (const root of roots) {
    const item = asRecord(root);
    if (!item) continue;
    const id = firstString(
      idCandidate(item.encoded_id),
      idCandidate(item.podcast_key),
      idCandidate(item.post_id),
      idCandidate(item.podcast_id),
      idCandidate(item.id),
    );
    if (id) return id;
  }
  return '';
}

function unwrapPodcastDetail(payload: unknown): PodcastApiItem | null {
  const roots: unknown[] = [payload];
  const rec = asRecord(payload);
  if (rec) {
    roots.push(rec.data, rec.podcast, rec.result);
    const data = asRecord(rec.data);
    if (data) roots.push(data.podcast);
  }

  for (const root of roots) {
    if (root && typeof root === 'object' && !Array.isArray(root)) {
      const item = root as PodcastApiItem;
      if (item.title || item.post_title || item.encoded_id || item.post_id) {
        return item;
      }
    }
  }
  return null;
}

async function requestPodcastJson(
  path: string,
  options: {
    token?: string;
    method?: 'GET' | 'POST';
    query?: Record<string, string | number | undefined>;
    body?: Record<string, unknown>;
  } = {},
): Promise<unknown> {
  const token = readToken(options.token);
  const method = options.method ?? 'GET';
  const response = await fetch(buildPodcastRestUrl(path, options.query), {
    method,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...podcastAuthHeadersFromToken(token),
      ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(method === 'POST' && options.body
      ? { body: JSON.stringify(options.body) }
      : {}),
  });

  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    throw new Error(
      extractApiMessage(
        payload,
        `Podcast request failed (${response.status})`,
      ),
    );
  }
  return payload;
}

export async function createPodcast(
  payload: CreatePodcastPayload,
  token?: string,
): Promise<unknown> {
  return requestPodcastJson(PODCAST_REST.createPodcast, {
    token,
    method: 'POST',
    body: payload,
  });
}

export async function updatePodcast(
  payload: UpdatePodcastPayload,
  token?: string,
): Promise<unknown> {
  return requestPodcastJson(PODCAST_REST.updatePodcast, {
    token,
    method: 'POST',
    body: payload,
  });
}

export async function changePodcastWriteStatus(params: {
  postId: string;
  status: PodcastModerationStatusCode;
  token?: string;
}): Promise<void> {
  // wp-beta rejects integer status and `rejected`; send active|inactive|draft.
  const payload = await requestPodcastJson(PODCAST_REST.changePodcastStatus, {
    token: params.token,
    method: 'POST',
    body: {
      post_id: params.postId,
      status: toPodcastChangeStatusWire(params.status),
    },
  });

  if (isPodcastChangeStatusFailed(payload)) {
    throw new Error(
      extractApiMessage(payload, 'Failed to change podcast status'),
    );
  }
}

/** Best-effort delete when create succeeded but status could not be applied. */
export async function deletePodcastPost(
  postId: string,
  token?: string,
): Promise<void> {
  const payload = await requestPodcastJson(PODCAST_REST.deletePost, {
    token,
    method: 'POST',
    body: { post_id: postId },
  });

  if (
    payload &&
    typeof payload === 'object' &&
    'success' in payload &&
    (payload as { success?: boolean }).success === false
  ) {
    throw new Error(extractApiMessage(payload, 'Failed to delete podcast'));
  }
}

export async function fetchPodcastAdminItem(
  encodedId: string,
  token?: string,
): Promise<PodcastApiItem | null> {
  const payload = await requestPodcastJson(PODCAST_REST.getPodcastAdmin, {
    token,
    query: {
      encoded_id: encodedId,
      podcast_id: encodedId,
      post_id: encodedId,
    },
  });
  return unwrapPodcastDetail(payload);
}

export async function getPodcastImagePresignedUrl(
  file: File,
  token?: string,
): Promise<{ uploadUrl: string; fileUrl: string }> {
  const payload = (await requestPodcastJson(PODCAST_REST.getImagePresignedUrl, {
    token,
    method: 'POST',
    body: {
      file_name: file.name,
      file_type: file.type,
      file_size: file.size,
    },
  })) as PresignedUploadResponse;

  if (!payload?.upload_url || !payload?.file_url) {
    throw new Error('Invalid image presigned URL response');
  }

  return { uploadUrl: payload.upload_url, fileUrl: payload.file_url };
}

export async function uploadToPresignedUrl(
  uploadUrl: string,
  file: File,
): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });

  if (!response.ok) {
    throw new Error(`Presigned upload failed (${response.status})`);
  }
}

export async function uploadPodcastImageFile(
  file: File,
  token?: string,
): Promise<string> {
  const { uploadUrl, fileUrl } = await getPodcastImagePresignedUrl(file, token);
  await uploadToPresignedUrl(uploadUrl, file);
  return fileUrl;
}

export type SavePodcastFormGuest = {
  name: string;
  designation: string;
  location: string;
  imageFile?: File;
  thumbUrl?: string;
};

export type SavePodcastFormInput = {
  mode: PodcastSaveMode;
  postId?: string;
  title: string;
  shortDescription: string;
  aboutHtml: string;
  podcastLink: string;
  publishDate: string;
  category?: string;
  /** Logged-in creator display name (list-podcasts has no author field). */
  authorName?: string;
  thumbnailFile?: File;
  thumbnailUrl?: string;
  guests: SavePodcastFormGuest[];
};

/** list-podcasts omits categories; stash in description for edit prefill. */
const CATEGORY_MARKER_RE = /<!--\s*ss-category:([\s\S]*?)-->/i;

export function embedPodcastCategoryMarker(
  description: string,
  category?: string,
): string {
  const without = description.replace(CATEGORY_MARKER_RE, '').trim();
  const label = category?.trim();
  if (!label) return without;
  return `<!--ss-category:${label}-->\n${without}`;
}

export function extractPodcastCategoryMarker(description: string): string {
  const match = description.match(CATEGORY_MARKER_RE);
  return match?.[1]?.trim() ?? '';
}

export function stripPodcastCategoryMarker(description: string): string {
  return description.replace(CATEGORY_MARKER_RE, '').trim();
}

function formatPublishDate(
  value: string,
  options?: { allowFuture?: boolean },
): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const normalized = trimmed.includes(':')
    ? trimmed.replace('T', ' ')
    : `${trimmed} 10:00:00`;
  if (options?.allowFuture === false) {
    const parsed = Date.parse(`${normalized.replace(' ', 'T')}+05:30`);
    if (Number.isFinite(parsed) && parsed > Date.now()) {
      // Future dates become WP `future` and drop out of inactive/active lists.
      return undefined;
    }
  }
  return normalized;
}

function buildDescription(shortDescription: string, aboutHtml: string): string {
  return [shortDescription.trim(), aboutHtml.trim()].filter(Boolean).join('\n\n');
}

async function buildGuestsPayload(
  guests: SavePodcastFormGuest[],
  token?: string,
): Promise<NonNullable<CreatePodcastPayload['guests']>> {
  const payload: NonNullable<CreatePodcastPayload['guests']> = [];
  for (const guest of guests) {
    if (!guest.name.trim()) continue;
    let thumb = guest.thumbUrl?.trim() || undefined;
    if (guest.imageFile) {
      thumb = await uploadPodcastImageFile(guest.imageFile, token);
    }
    payload.push({
      name: guest.name.trim(),
      designation: guest.designation.trim() || undefined,
      intro: guest.location.trim() || undefined,
      thumb,
    });
  }
  return payload;
}

export async function savePodcastFromForm(
  input: SavePodcastFormInput,
  token?: string,
): Promise<unknown> {
  let thumbnail = input.thumbnailUrl?.trim() || undefined;
  if (input.thumbnailFile) {
    thumbnail = await uploadPodcastImageFile(input.thumbnailFile, token);
  }

  const guests = await buildGuestsPayload(input.guests, token);
  const category = input.category?.trim();
  const authorName = input.authorName?.trim();
  const description = embedPodcastCategoryMarker(
    buildDescription(input.shortDescription, input.aboutHtml) ||
      input.title.trim(),
    category,
  );

  // WP list-podcasts does not return categories/author. Until the plugin
  // exposes those fields, stash them in interviewer_* (toggle stays off so
  // public UI does not show an interviewer block).
  const body: CreatePodcastPayload = {
    title: input.title.trim(),
    description,
    short_description: input.shortDescription.trim() || undefined,
    video_type: 'link',
    video_link: input.podcastLink.trim() || undefined,
    thumbnail,
    publish_date: formatPublishDate(input.publishDate, {
      allowFuture: input.mode !== 'submit',
    }),
    show_publish_time: 1,
    views_toggle: 1,
    comments_toggle: 1,
    interviewer_toggle: 0,
    interviewer_name: authorName || undefined,
    interviewer_designation: category || undefined,
    guest_toggle: guests.length ? 1 : 0,
    guests: guests.length ? guests : undefined,
    categories: category ? [category] : undefined,
  };

  const existingId = input.postId?.trim();
  let saveResult: unknown;
  let postId = existingId ?? '';

  try {
    if (existingId) {
      saveResult = await updatePodcast({ ...body, post_id: existingId }, token);
      postId = extractPodcastPostId(saveResult) || existingId;
    } else {
      saveResult = await createPodcast(body, token);
      postId = extractPodcastPostId(saveResult);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/signature verification failed/i.test(message)) {
      throw new Error(
        'Signature verification failed: WordPress podcast API rejected the portal token. Backend must align JWT secret between api-beta and wp-beta.',
      );
    }
    throw error;
  }

  if (!postId) {
    throw new Error(
      'Podcast saved but post id is missing, so status could not be set to pending/draft.',
    );
  }

  const nextStatus =
    input.mode === 'submit'
      ? PODCAST_MODERATION_STATUS.pending
      : PODCAST_MODERATION_STATUS.draft;

  try {
    await changePodcastWriteStatus({
      postId,
      status: nextStatus,
      token,
    });
  } catch (error) {
    // create-podcast already ran — WP default is often publish/active. If we
    // leave the orphan, My Stories shows extra Published rows the user never
    // meant to publish. Roll back new creates when status cannot be applied.
    if (!existingId && postId) {
      try {
        await deletePodcastPost(postId, token);
      } catch (cleanupError) {
        console.warn(
          '[podcasts] Failed to roll back create after status error:',
          cleanupError instanceof Error ? cleanupError.message : cleanupError,
        );
      }
    }
    const message = error instanceof Error ? error.message : String(error);
    if (/signature verification failed/i.test(message)) {
      throw new Error(
        'Signature verification failed: WordPress podcast API rejected the portal token. Backend must align JWT secret between api-beta and wp-beta.',
      );
    }
    throw error;
  }

  writePodcastMetaCache(
    [postId, existingId, input.title.trim(), input.postId],
    {
      category,
      authorName,
      thumbnailUrl: thumbnail,
      useDefaultCover: !thumbnail,
    },
  );

  return saveResult;
}

/** Submit a new podcast for review (pending / inactive). Never publishes. */
export async function publishPodcastFromForm(
  input: Omit<SavePodcastFormInput, 'mode' | 'postId'>,
  token?: string,
): Promise<unknown> {
  return savePodcastFromForm({ ...input, mode: 'submit' }, token);
}

export type PodcastUploadPrefill = {
  postId: string;
  title: string;
  shortDescription: string;
  category: string;
  aboutHtml: string;
  podcastLink: string;
  publishDate: string;
  thumbnailUrl: string;
  status: string;
  guests: Array<{
    name: string;
    location: string;
    designation: string;
    thumbUrl: string;
  }>;
};

function splitStoredDescription(raw: string): {
  shortDescription: string;
  aboutHtml: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { shortDescription: '', aboutHtml: '' };
  const parts = trimmed.split(/\n\n+/);
  if (parts.length >= 2) {
    return {
      shortDescription: parts[0].trim(),
      aboutHtml: parts.slice(1).join('\n\n').trim(),
    };
  }
  return { shortDescription: '', aboutHtml: trimmed };
}

/** About is the body after the short blurb, not the full WP description blob. */
function deriveAboutHtml(storedShort: string, storedBody: string): string {
  const short = storedShort.trim();
  const body = storedBody.trim();
  if (!body) return '';
  const split = splitStoredDescription(body);
  if (!short) return split.aboutHtml;
  if (body === short) return '';
  if (split.shortDescription === short && split.aboutHtml) {
    return split.aboutHtml;
  }
  if (body.startsWith(short)) {
    return body.slice(short.length).trim();
  }
  return body;
}

function toPublishDateInput(raw: string): string {
  const match = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? '';
}

function mapGuest(guest: PodcastApiGuest) {
  return {
    name: guest.name?.trim() ?? '',
    location: firstString(guest.intro, guest.location),
    designation: guest.designation?.trim() ?? '',
    thumbUrl: guest.thumb?.trim() ?? '',
  };
}

export function mapPodcastItemToUploadPrefill(
  item: PodcastApiItem,
): PodcastUploadPrefill | null {
  const postId = firstString(
    item.encoded_id,
    item.podcast_key,
    item.post_id,
    item.podcast_id,
    item.id,
  );
  const title = firstString(item.title, item.post_title);
  if (!postId || !title) return null;

  const storedShort = firstString(
    item.short_description,
    item.shortDescription,
    item.excerpt,
  );
  const storedBodyRaw = firstString(
    item.description,
    item.post_content,
    item.content,
  );
  const categoryFromMarker = extractPodcastCategoryMarker(storedBodyRaw);
  const storedBody = stripPodcastCategoryMarker(storedBodyRaw);
  const split = splitStoredDescription(storedBody);
  const shortDescription = storedShort || split.shortDescription;
  const aboutHtml = stripHtmlImages(deriveAboutHtml(storedShort, storedBody));

  return {
    postId,
    title,
    shortDescription,
    category:
      item.categories?.[0]?.trim() ||
      categoryFromMarker ||
      item.interviewer_designation?.trim() ||
      '',
    aboutHtml,
    podcastLink: firstString(item.video_link),
    publishDate: toPublishDateInput(
      firstString(item.publish_date, item.posted_date, item.post_date, item.date),
    ),
    thumbnailUrl: firstString(
      item.thumbnail,
      item.featured_image,
      item.image,
    ),
    status: firstString(item.status),
    guests: Array.isArray(item.guests) ? item.guests.map(mapGuest) : [],
  };
}

const PODCAST_TITLE_MAX = 100;

export function duplicatePodcastTitle(title: string): string {
  const trimmed = title.trim() || 'Untitled';
  if (trimmed.toLowerCase().startsWith('copy of ')) {
    return trimmed.slice(0, PODCAST_TITLE_MAX);
  }
  return `Copy of ${trimmed}`.slice(0, PODCAST_TITLE_MAX);
}

/** Map an existing podcast into a new draft create (no postId). */
export function mapPodcastItemToDuplicateFormInput(
  item: PodcastApiItem,
  options?: { authorName?: string },
): SavePodcastFormInput | null {
  const prefill = mapPodcastItemToUploadPrefill(item);
  if (!prefill) return null;

  return {
    mode: 'draft',
    title: duplicatePodcastTitle(prefill.title),
    shortDescription: prefill.shortDescription,
    aboutHtml: prefill.aboutHtml,
    podcastLink: prefill.podcastLink,
    publishDate: todayIstIsoDate(),
    category: prefill.category,
    authorName: options?.authorName,
    thumbnailUrl: prefill.thumbnailUrl || undefined,
    guests: prefill.guests.map((guest) => ({
      name: guest.name,
      designation: guest.designation,
      location: guest.location,
      thumbUrl: guest.thumbUrl || undefined,
    })),
  };
}
