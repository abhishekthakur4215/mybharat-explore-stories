import { FEATURED_STORIES } from "@/data/featured-stories";

import {
  decodeArticleIdToken,
  decodeBlogIdToken,
  resolveArticleIdParam,
  resolveBlogIdParam,
} from "./urlIdObfuscation";

export type RouteIdKind = "encoded" | "numeric" | "static";

const STATIC_STORY_SLUGS = new Set(FEATURED_STORIES.map((story) => story.id));

function normalizeRouteSegment(value: string): string {
  const trimmed = value.split("?")[0]?.split("#")[0]?.trim() ?? "";
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

export function isEncodedPublicSlug(id: string): boolean {
  const token = normalizeRouteSegment(id);
  return decodeBlogIdToken(token) != null || decodeArticleIdToken(token) != null;
}

export function isStaticStorySlug(id: string): boolean {
  const token = normalizeRouteSegment(id);
  if (!token) return false;
  if (/^\d+$/.test(token)) return false;
  if (isEncodedPublicSlug(token)) return false;
  return STATIC_STORY_SLUGS.has(token);
}

export function resolveRouteIdKind(
  id: string,
  content: "blog" | "article",
): RouteIdKind {
  const token = normalizeRouteSegment(id);
  if (content === "blog" && isStaticStorySlug(token)) return "static";
  if (content === "blog" && decodeBlogIdToken(token) != null) return "encoded";
  if (content === "article" && decodeArticleIdToken(token) != null) {
    return "encoded";
  }
  if (/^\d+$/.test(token) && Number(token) > 0) return "numeric";
  if (content === "blog" && isStaticStorySlug(token)) return "static";
  return "static";
}

/** Resolve a `/stories/[id]` segment to numeric blog_id (0 when invalid). */
export function resolveBlogRouteId(id: string): number {
  return resolveBlogIdParam(normalizeRouteSegment(id));
}

/** Resolve an `/articles/[id]` segment to numeric article_id (0 when invalid). */
export function resolveArticleRouteId(id: string): number {
  return resolveArticleIdParam(normalizeRouteSegment(id));
}
