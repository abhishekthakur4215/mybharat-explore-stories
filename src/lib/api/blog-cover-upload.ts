/**
 * Blog cover image uploads: Yuva presigned PUT to S3, then CDN-relative path.
 * Ported from mybharat_blog_frontend uploadFileToS3.
 */

import { YUVA_API_BASE_URL } from '@/constants/constants';
import { readAuthToken } from '@/lib/auth-token';
import { compressImageForUpload } from '@/utils/compressImageForUpload';

const BLOG_IMAGES_FOLDER = 'blogs/blog_images';
const ARTICLE_IMAGES_FOLDER = 'articles';

type PresignedUploadResponse = {
  presigned_url: string;
  s3_file_name: string;
};

type YuvaUploadTarget = {
  folderName: string;
  /** CDN-relative path prefix, e.g. `/articles` or `/blogs/blog_images`. */
  pathPrefix: string;
};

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
  const base = YUVA_API_BASE_URL;
  if (!base) {
    throw new Error('NEXT_PUBLIC_YUVA_BASE_URL is not configured');
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

async function getPresignedUploadUrl(
  file: File,
  folderName: string,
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

async function uploadImageToS3(
  file: File,
  target: YuvaUploadTarget,
): Promise<string> {
  const toUpload = await compressImageForUpload(file);
  const presignedRes = await getPresignedUploadUrl(
    toUpload,
    target.folderName,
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

  const prefix = target.pathPrefix.replace(/\/$/, '');
  return `${prefix}/${presignedRes.s3_file_name}`;
}

/**
 * Uploads a blog cover image to S3 via Yuva presigned URL.
 * Returns the object path under CDN (`/blogs/blog_images/…`), not a full URL.
 */
export async function uploadBlogImageToS3(file: File): Promise<string> {
  return uploadImageToS3(file, {
    folderName: BLOG_IMAGES_FOLDER,
    pathPrefix: '/blogs/blog_images',
  });
}

/**
 * Uploads an article cover image to S3 via Yuva presigned URL.
 * Returns the object path under CDN (`/articles/…`), not a full URL.
 */
export async function uploadArticleImageToS3(file: File): Promise<string> {
  return uploadImageToS3(file, {
    folderName: ARTICLE_IMAGES_FOLDER,
    pathPrefix: '/articles',
  });
}
