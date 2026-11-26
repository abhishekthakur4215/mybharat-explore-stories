/**
 * Development-only upload proxy for Upload Reel.
 *
 * In a browser on `localhost`, the Yuva presign endpoint and the S3 PUT are blocked by CORS
 * ("Failed to fetch"). This route runs both steps server-side (no CORS) and returns the
 * object URL. It is disabled outside `NODE_ENV=development`; deployed builds upload
 * straight from the browser like the other forms.
 */
import { resolveCdnBaseUrl, resolveYuvaBaseUrl } from '@/lib/env';
import {
  ensureDotBeforeExtension,
  resolvePresignedObjectFileName,
} from '@/lib/media/s3-file-name';

export const runtime = 'nodejs';

const FOLDER = 'reels';
const MAX_BYTES = 200 * 1024 * 1024;

type PresignedResponse = { presigned_url?: string; s3_file_name?: string };

function json(body: unknown, status: number): Response {
  return Response.json(body, { status });
}

function safeFileName(name: string): string {
  const lastDot = name.lastIndexOf('.');
  const ext = lastDot > 0 ? name.slice(lastDot) : '';
  const base =
    (lastDot > 0 ? name.slice(0, lastDot) : name || 'file')
      .trim()
      .replace(/[^a-zA-Z0-9]/g, '') || 'file';
  return `${base}${ext}`;
}

export async function POST(request: Request): Promise<Response> {
  if (process.env.NODE_ENV !== 'development') {
    return json({ message: 'Not found' }, 404);
  }

  const authorization = request.headers.get('authorization')?.trim() ?? '';
  if (!/^Bearer\s+\S+/i.test(authorization)) {
    return json({ message: 'Token is missing' }, 401);
  }

  const yuvaBase = resolveYuvaBaseUrl();
  const cdnBase = resolveCdnBaseUrl();
  if (!yuvaBase || !cdnBase) {
    return json(
      { message: 'NEXT_PUBLIC_YUVA_BASE_URL / NEXT_PUBLIC_CDN_BASE_URL is not configured' },
      500,
    );
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return json({ message: 'file is required' }, 400);
  }
  if (file.size > MAX_BYTES) {
    return json({ message: 'File is too large' }, 413);
  }

  const body = new URLSearchParams();
  body.append('file_name', safeFileName(file.name));
  body.append('folder_name', FOLDER);

  const presignRes = await fetch(`${yuvaBase}/index.php/tasks/get_file_presigned_url`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json',
      Authorization: authorization,
    },
    body,
  });
  if (!presignRes.ok) {
    return json({ message: `Failed to get upload URL (${presignRes.status})` }, 502);
  }
  const presignText = await presignRes.text();
  let presigned: PresignedResponse | null = null;
  try {
    presigned = JSON.parse(presignText) as PresignedResponse;
  } catch {
    presigned = null;
  }
  if (!presigned?.presigned_url || !presigned.s3_file_name) {
    // Dev-only route: show what Yuva actually returned (token is never included).
    const upstream = presignText.replace(/\s+/g, ' ').slice(0, 300);
    return json(
      { message: `Invalid presigned URL response from Yuva (folder "${FOLDER}"): ${upstream}` },
      502,
    );
  }
  if (!presigned.presigned_url.startsWith('https://')) {
    return json({ message: 'Unexpected upload URL' }, 502);
  }

  const putRes = await fetch(presigned.presigned_url, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: Buffer.from(await file.arrayBuffer()),
  });
  if (!putRes.ok) {
    return json({ message: `S3 upload failed (${putRes.status})` }, 502);
  }

  const lastDot = file.name.lastIndexOf('.');
  const extension =
    lastDot > 0 ? file.name.slice(lastDot + 1).toLowerCase() : '';
  const objectName = resolvePresignedObjectFileName({
    s3FileName: ensureDotBeforeExtension(presigned.s3_file_name, extension),
    extension,
  });
  return json({ url: `${cdnBase}/${FOLDER}/${objectName}` }, 200);
}
