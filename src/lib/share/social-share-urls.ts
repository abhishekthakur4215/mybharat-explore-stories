export type SocialSharePlatform = 'whatsapp' | 'linkedin' | 'facebook';

const SHARE_DESCRIPTION_MAX = 200;

export function clipShareDescription(raw: string): string {
  const plain = raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (plain.length <= SHARE_DESCRIPTION_MAX) return plain;
  return `${plain.slice(0, SHARE_DESCRIPTION_MAX - 1).trimEnd()}…`;
}

/** Share the public page, not management/filter query strings. */
export function stripShareUrlQuery(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return url.split('#')[0]?.split('?')[0] ?? url;
  }
}

export function buildSocialShareText(
  title: string,
  description?: string,
): string {
  const heading = title.trim();
  const summary = description?.replace(/\s+/g, ' ').trim() ?? '';
  if (heading && summary) return `${heading}\n\n${summary}`;
  return heading || summary;
}

export function getSocialShareUrl(
  platform: SocialSharePlatform,
  pageUrl: string,
  title: string,
  description?: string,
): string {
  const cleanUrl = stripShareUrlQuery(pageUrl);
  const encodedUrl = encodeURIComponent(cleanUrl);
  const text = buildSocialShareText(title, description);
  const encodedText = encodeURIComponent(text);

  switch (platform) {
    case 'whatsapp':
      return text
        ? `https://wa.me/?text=${encodedText}%0A%0A${encodedUrl}`
        : `https://wa.me/?text=${encodedUrl}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
    case 'facebook':
      return text
        ? `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`
        : `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
  }
}
