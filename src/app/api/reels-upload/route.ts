import { requestMybPresignedUrl } from '@/lib/api/myb-presigned-url';
import { resolveCdnBaseUrl } from '@/lib/env';

export const runtime = 'nodejs';

const MAX_BYTES = 200 * 1024 * 1024;
const ALLOWED_FOLDERS = ['reels/reel_images', 'reels/reel_videos'];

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
  const folder = String(form?.get('folder') ?? '');
  if (!ALLOWED_FOLDERS.includes(folder)) {
    return json({ message: 'Invalid folder' }, 400);
  }

  let presigned;
  try {
    presigned = await requestMybPresignedUrl({
      fileName: file.name,
      mimeType: file.type,
      folderName: folder,
      authorization,
    });
  } catch (error) {
    return json(
      { message: error instanceof Error ? error.message : 'Failed to get upload URL' },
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

  return json({ url: `${cdnBase}/${folder}/${presigned.s3_file_name}` }, 200);
}
