/**
 * Blog cover image uploads: Yuva presigned PUT to S3, then CDN-relative path.
 * Ported from mybharat_blog_frontend uploadFileToS3.
 */

import { appBasePath } from '@/constants/constants';
import { readAuthToken } from '@/lib/auth-token';
import { compressImageForUpload } from '@/utils/compressImageForUpload';

const BLOG_IMAGES_FOLDER = 'blogs/blog_images';

type PresignedUploadResponse = {
  presigned_url: string;
  s3_file_name: string;
};

function yuvaApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_YUVA_BASE_URL ?? '').replace(/\/$/, '');
}

/** Sanitizes the original name for S3 keys without introducing special characters. */
function buildFileName(file: File): string {
  const lastDot = file.name.lastIndexOf('.');
  const ext = lastDot > 0 ? file.name.slice(lastDot) : '';
  const base =
    (lastDot > 0 ? file.name.slice(0, lastDot) : file.name || 'file')
      .trim()
      .replace(/[^a-zA-Z0-9]/g, '') || 'file';
  return `${base}${ext}`;
}

function buildYuvaUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;

  // Browser: same-origin proxy (next.config rewrite) avoids CORS to yuva-beta.
  if (typeof window !== 'undefined') {
    const prefix = appBasePath ? `${appBasePath}/api/yuva-proxy` : '/api/yuva-proxy';
    return `${prefix}${normalized}`;
  }

  const base = yuvaApiBaseUrl();
  if (!base) {
    throw new Error('NEXT_PUBLIC_YUVA_BASE_URL is not configured');
  }
  return `${base}${normalized}`;
}

async function getPresignedUploadUrl(
  file: File,
  folderName: typeof BLOG_IMAGES_FOLDER,
): Promise<PresignedUploadResponse> {
  const token = readAuthToken();
  if (!token) {
    throw new Error(
      'Token is missing. Login so cookie `token` is set before uploading.',
    );
  }

  const body = new URLSearchParams();
  body.append('file_name', buildFileName(file));
  body.append('folder_name', folderName);

  const res = await fetch(buildYuvaUrl('/tasks/get_file_presigned_url'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body,
  });

  if (!res.ok) {
    throw new Error(`Failed to get upload URL (${res.status})`);
  }

  const data = (await res.json()) as PresignedUploadResponse;
  if (!data?.presigned_url || !data?.s3_file_name) {
    throw new Error('Invalid presigned URL response');
  }
  return data;
}

/**
 * Uploads a blog cover image to S3 via Yuva presigned URL.
 * Returns the object path under CDN (`/blogs/blog_images/…`), not a full URL.
 */
export async function uploadBlogImageToS3(file: File): Promise<string> {
  const toUpload = await compressImageForUpload(file);
  const presignedRes = await getPresignedUploadUrl(
    toUpload,
    BLOG_IMAGES_FOLDER,
  );

  const putHeaders = {
    'Content-Type': toUpload.type || 'application/octet-stream',
  };
  let putRes = await fetch(presignedRes.presigned_url, {
    method: 'PUT',
    body: toUpload,
    headers: putHeaders,
  });

  if (!putRes.ok) {
    await new Promise((r) => setTimeout(r, 400));
    putRes = await fetch(presignedRes.presigned_url, {
      method: 'PUT',
      body: toUpload,
      headers: putHeaders,
    });
  }

  if (!putRes.ok) {
    throw new Error(`S3 upload failed: ${putRes.status}`);
  }

  return `/blogs/blog_images/${presignedRes.s3_file_name}`;
}
