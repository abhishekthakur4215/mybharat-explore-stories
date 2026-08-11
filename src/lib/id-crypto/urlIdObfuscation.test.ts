import {
  decodeArticleIdToken,
  decodeBlogIdToken,
  decodeUrlId,
  encodeArticleIdParam,
  encodeBlogIdParam,
  encodeUrlId,
  resolveArticleIdParam,
  resolveBlogIdParam,
} from "./urlIdObfuscation";

describe("urlIdObfuscation", () => {
  it("round-trips blog ids through encodeUrlId and decodeUrlId", () => {
    for (const id of [1, 42, 504, 66737235]) {
      const token = encodeUrlId("blog", id);
      expect(decodeUrlId(token)).toEqual({ kind: "blog", id });
    }
  });

  it("round-trips article ids through encodeUrlId and decodeUrlId", () => {
    for (const id of [1, 42, 504]) {
      const token = encodeUrlId("article", id);
      expect(decodeUrlId(token)).toEqual({ kind: "article", id });
    }
  });

  it("blog and article tokens differ for the same numeric id", () => {
    expect(encodeUrlId("blog", 504)).not.toBe(encodeUrlId("article", 504));
  });

  it("encodeBlogIdParam wraps token for safe query/path use", () => {
    const token = encodeBlogIdParam(99);
    expect(token).not.toContain(":");
    expect(decodeBlogIdToken(decodeURIComponent(token))).toBe(99);
  });

  it("encodeArticleIdParam wraps token for safe query/path use", () => {
    const token = encodeArticleIdParam(99);
    expect(decodeArticleIdToken(decodeURIComponent(token))).toBe(99);
  });

  it("resolveBlogIdParam accepts obfuscated tokens and legacy numeric ids", () => {
    const param = encodeBlogIdParam(123);
    expect(resolveBlogIdParam(param)).toBe(123);
    expect(resolveBlogIdParam("456")).toBe(456);
  });

  it("resolveArticleIdParam accepts obfuscated tokens and legacy numeric ids", () => {
    const param = encodeArticleIdParam(123);
    expect(resolveArticleIdParam(param)).toBe(123);
    expect(resolveArticleIdParam("456")).toBe(456);
  });

  it("resolveBlogIdParam rejects legacy numeric when disabled", () => {
    expect(resolveBlogIdParam("456", { allowLegacyNumeric: false })).toBe(0);
  });

  it("resolveBlogIdParam returns 0 for empty or invalid input", () => {
    expect(resolveBlogIdParam("")).toBe(0);
    expect(resolveBlogIdParam("not-a-token")).toBe(0);
    expect(resolveBlogIdParam("-1")).toBe(0);
  });

  it("encodeUrlId throws for invalid ids", () => {
    expect(() => encodeUrlId("blog", 0)).toThrow("Invalid id");
    expect(() => encodeUrlId("blog", -5)).toThrow("Invalid id");
  });

  it("decodeUrlId returns null for tampered tokens", () => {
    expect(decodeUrlId("!!!")).toBeNull();
    expect(decodeUrlId("")).toBeNull();
  });

  it("matches blog frontend token for id 504", () => {
    expect(encodeBlogIdParam(504)).toBe("DxUND1tHUUA");
  });
});
