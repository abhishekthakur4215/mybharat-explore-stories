import { encodeArticleIdParam, encodeBlogIdParam } from "./urlIdObfuscation";
import {
  isEncodedPublicSlug,
  isStaticStorySlug,
  resolveArticleRouteId,
  resolveBlogRouteId,
} from "./route-id";

describe("route-id helpers", () => {
  it("detects encoded blog and article slugs", () => {
    expect(isEncodedPublicSlug(encodeBlogIdParam(504))).toBe(true);
    expect(isEncodedPublicSlug(encodeArticleIdParam(27))).toBe(true);
    expect(isEncodedPublicSlug("504")).toBe(false);
    expect(isEncodedPublicSlug("creating-impact")).toBe(false);
  });

  it("resolves blog route segments including legacy numeric", () => {
    expect(resolveBlogRouteId("504")).toBe(504);
    expect(resolveBlogRouteId(encodeBlogIdParam(504))).toBe(504);
    expect(resolveBlogRouteId("creating-impact")).toBe(0);
  });

  it("resolves article route segments including legacy numeric", () => {
    expect(resolveArticleRouteId("42")).toBe(42);
    expect(resolveArticleRouteId(encodeArticleIdParam(42))).toBe(42);
  });

  it("recognizes static featured story slugs", () => {
    expect(isStaticStorySlug("creating-impact")).toBe(true);
    expect(isStaticStorySlug(encodeBlogIdParam(1))).toBe(false);
  });
});
