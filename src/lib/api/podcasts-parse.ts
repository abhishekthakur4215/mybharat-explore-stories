import type { PodcastApiItem } from '@/types/podcast';

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number(code)),
    );
}

/**
 * Parse public admin-ajax HTML cards (same source as mybharat.gov.in/pages/podcasts/).
 * Shared by server SSR and browser fallback (no Node-only APIs).
 */
export function parsePodcastAjaxHtml(html: string): PodcastApiItem[] {
  const items: PodcastApiItem[] = [];
  const seen = new Set<string>();
  const videoBySlug = new Map<string, string>();

  for (const match of html.matchAll(
    /data-vid="([^"]+)"\s+data-slug="([^"]+)"/gi,
  )) {
    videoBySlug.set(match[2], match[1]);
  }

  const cardChunks = html.split(/<h1 class="episode-title">/i).slice(1);
  for (const chunk of cardChunks) {
    const titleMatch = chunk.match(
      /<a[^>]*href="[^"]*\/podcasts\/([^"/]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/i,
    );
    if (!titleMatch) continue;

    const slug = titleMatch[1].trim();
    const title = decodeHtmlEntities(
      titleMatch[2].replace(/<[^>]+>/g, '').trim(),
    );
    if (!slug || !title || seen.has(slug)) continue;
    seen.add(slug);

    const dateMatch = chunk.match(
      /<div class="publish-date"[^>]*>\s*([\s\S]*?)\s*<\/div>/i,
    );
    const descMatch = chunk.match(
      /<div class="publish_content"[^>]*>\s*([\s\S]*?)\s*(?:View More|<\/div>)/i,
    );
    const viewsMatch = chunk.match(
      /<div class="views"[^>]*>\s*([\d,]+)\s*Views?/i,
    );

    const youtubeId = videoBySlug.get(slug);

    items.push({
      slug,
      title,
      description: descMatch
        ? decodeHtmlEntities(descMatch[1].replace(/<[^>]+>/g, '').trim())
        : undefined,
      thumbnail: youtubeId
        ? `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`
        : undefined,
      publish_date: dateMatch
        ? decodeHtmlEntities(dateMatch[1].replace(/<[^>]+>/g, '').trim())
        : undefined,
      views: viewsMatch?.[1]?.replace(/,/g, ''),
      video_type: youtubeId ? 'youtube' : undefined,
      video_link: youtubeId
        ? `https://www.youtube.com/watch?v=${youtubeId}`
        : undefined,
    });
  }

  return items;
}
