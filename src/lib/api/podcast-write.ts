'use client';

import {
  PODCAST_REST,
  buildPodcastRestUrl,
} from '@/lib/api/podcast-config';
import { authHeadersFromToken, readAuthToken } from '@/lib/auth-token';

export type CreatePodcastPayload = {
  title?: string;
  description?: string;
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
};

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
  const message = (payload as { message?: unknown }).message;
  return typeof message === 'string' && message.trim()
    ? message.trim()
    : fallback;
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
      ...authHeadersFromToken(token),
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

export async function checkPodcastModuleAuth(token?: string): Promise<void> {
  await requestPodcastJson(PODCAST_REST.moduleAuth, {
    token,
    method: 'POST',
    body: { module: 'podcast' },
  });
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

export type PublishPodcastFormInput = {
  title: string;
  shortDescription: string;
  aboutHtml: string;
  podcastLink: string;
  publishDate: string;
  thumbnailFile?: File;
  guests: Array<{
    name: string;
    designation: string;
    location: string;
    imageFile?: File;
  }>;
};

function formatPublishDate(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes(':')) return trimmed.replace('T', ' ');
  return `${trimmed} 10:00:00`;
}

export async function publishPodcastFromForm(
  input: PublishPodcastFormInput,
  token?: string,
): Promise<unknown> {
  await checkPodcastModuleAuth(token);

  let thumbnail: string | undefined;
  if (input.thumbnailFile) {
    thumbnail = await uploadPodcastImageFile(input.thumbnailFile, token);
  }

  const guests = [];
  for (const guest of input.guests) {
    if (!guest.name.trim()) continue;
    let thumb: string | undefined;
    if (guest.imageFile) {
      thumb = await uploadPodcastImageFile(guest.imageFile, token);
    }
    guests.push({
      name: guest.name.trim(),
      designation: guest.designation.trim() || undefined,
      intro: guest.location.trim() || undefined,
      thumb,
    });
  }

  const description = [input.shortDescription.trim(), input.aboutHtml.trim()]
    .filter(Boolean)
    .join('\n\n');

  return createPodcast(
    {
      title: input.title.trim(),
      description: description || input.title.trim(),
      video_type: 'link',
      video_link: input.podcastLink.trim(),
      thumbnail,
      publish_date: formatPublishDate(input.publishDate),
      show_publish_time: 1,
      views_toggle: 1,
      comments_toggle: 1,
      interviewer_toggle: 0,
      guest_toggle: guests.length ? 1 : 0,
      guests: guests.length ? guests : undefined,
    },
    token,
  );
}
