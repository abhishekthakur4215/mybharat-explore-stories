/**
 * Custom next/image loader — serves local `/images/...` via basePath static files.
 * Avoids `/_next/image` 400s behind reverse-proxy + basePath deployments.
 * Remote http(s) URLs are returned unchanged.
 */
export default function imageLoader({ src }: { src: string }): string {
  if (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('data:') ||
    src.startsWith('blob:')
  ) {
    return src;
  }

  const basePath = (
    process.env.NEXT_PUBLIC_BASE_PATH ?? '/success-stories'
  ).replace(/\/$/, '');

  const path = src.startsWith('/') ? src : `/${src}`;
  if (!basePath) return path;
  if (path === basePath || path.startsWith(`${basePath}/`)) return path;
  return `${basePath}${path}`;
}
