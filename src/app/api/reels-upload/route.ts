/**
 * Development-only upload proxy for Upload Reel.
 *
 * In a browser on `localhost`, the S3 PUT (and possibly the presign call) is blocked
 * by CORS ("Failed to fetch"). This route runs both steps server-side (no CORS) and
 * returns the object URL. It is disabled outside `NODE_ENV=development`; deployed
 * builds upload straight from the browser like the other forms.
 * Presign uses the same Voices `get-myb-presigned-url` API as every other upload.
 */
import { requestMybPresignedUrl } from '@/lib/api/myb-presigned-url';
import { resolveCdnBaseUrl } from '@/lib/env';

export const runtime = 'nodejs';

/** Same as REELS_S3_FOLDER in `@/lib/api/reels` (not imported: client-only module). */
const FOLDER = 'reels';
const MAX_BYTES = 200 * 1024 * 1024;

function json(body: unknown, status: number): Response {
  return Response.json(body, { status });
}

export async function POST(request: Request): Promise<Response> {
  if (process.env.NODE_ENV !== 'development') {
    return json({ message: 'Not found' }, 404);
  }

  const authorization = request.headers.get('authorization')?.trim() ?? '';
  if (!/^Bearer\s+\S+/i.test(authorization)) {
    return json({ message: 'Token is missing' }, 401);
  }

  const cdnBase = resolveCdnBaseUrl();
  if (!cdnBase) {
    return json({ message: 'NEXT_PUBLIC_CDN_BASE_URL is not configured' }, 500);
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return json({ message: 'file is required' }, 400);
  }
  if (file.size > MAX_BYTES) {
    return json({ message: 'File is too large' }, 413);
  }

  let presigned;
  try {
    presigned = await requestMybPresignedUrl({
      fileName: file.name,
      mimeType: file.type,
      folderName: FOLDER,
      authorization,
    });
  } catch (error) {
    return json(
      {
        message: `${error instanceof Error ? error.message : 'Failed to get upload URL'} (folder "${FOLDER}")`,
      },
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

  return json({ url: `${cdnBase}/${FOLDER}/${presigned.s3_file_name}` }, 200);
}
