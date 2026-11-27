/** Presigned S3 upload URLs from `POST /voices/v1/get-myb-presigned-url`. */
import { resolveStoriesApiBaseUrl } from '@/lib/env';
import { resolvePresignedObjectFileName } from '@/lib/media/s3-file-name';

export type MybPresignedUpload = {
  presigned_url: string;
  s3_file_name: string;
};

type MybPresignResponse = {
  data?: {
    s3_presigned_put_url?: string;
    path?: string;
    s3_file_name?: string;
  };
};

/** e.g. `My Photo.webp` → `{ file_name: "MyPhoto", file_extension: ".webp" }` */
export function buildMybPresignRequestBody(
  fileName: string,
  folderName: string,
  mimeType = '',
) {
  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const extension =
    dot > 0
      ? fileName.slice(dot + 1)
      : (mimeType.split('/')[1] ?? '').split('+')[0];

  return {
    file_name: base.replace(/[^a-zA-Z0-9]/g, '') || 'file',
    folder_name: folderName,
    file_extension: extension ? `.${extension.toLowerCase()}` : '',
  };
}

export function parseMybPresignResponse(
  json: MybPresignResponse | null,
): MybPresignedUpload {
  const data = json?.data;
  const presignedUrl = data?.s3_presigned_put_url;
  if (!presignedUrl || (!data?.s3_file_name && !data?.path)) {
    throw new Error('Invalid presigned URL response');
  }

  return {
    presigned_url: presignedUrl,
    s3_file_name: resolvePresignedObjectFileName({
      s3FileName: data.s3_file_name,
      path: data.path,
      presignedUrl,
    }),
  };
}

export async function requestMybPresignedUrl(options: {
  fileName: string;
  mimeType?: string;
  folderName: string;
  authorization: string;
}): Promise<MybPresignedUpload> {
  const base = resolveStoriesApiBaseUrl();
  if (!base) {
    throw new Error('NEXT_PUBLIC_STORIES_API_BASE_URL is not configured');
  }

  const res = await fetch(`${base}/voices/v1/get-myb-presigned-url`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: options.authorization,
    },
    body: JSON.stringify(
      buildMybPresignRequestBody(
        options.fileName,
        options.folderName,
        options.mimeType,
      ),
    ),
  });

  if (!res.ok) {
    throw new Error(`Failed to get upload URL (${res.status})`);
  }

  return parseMybPresignResponse(await res.json().catch(() => null));
}
