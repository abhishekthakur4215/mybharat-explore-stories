/**
 * Content id obfuscation for public URLs only — ported from mybharat_blog_frontend
 * (`src/utils/urlIdObfuscation.ts`) with an additional `article` kind for Success Stories.
 *
 * ## NOT A SECURITY BOUNDARY (SAST-004)
 *
 * Purpose: privacy/UX only — avoid sequential numeric ids in public `/stories/...`
 * and article detail URLs.
 *
 * This is NOT authentication, NOT encryption, and NOT access control.
 * The XOR pad ships in the client bundle, so tokens can be trivially decoded.
 * Backend APIs must authorize by session token / role / ownership and must never
 * treat an obscured id as proof of permission. See `SECURITY.md`.
 */

export type UrlIdKind = "blog" | "article";

/**
 * Public constant used only to obscure URL segments.
 * Must stay in sync with mybharat_blog_frontend — changing invalidates existing tokens.
 * Visible in the client bundle; do not treat as a secret.
 */
const OBFUSCATION_KEY = "mybharat-voices-default-url-key";

function obfuscationKeyBytes(): Uint8Array {
  return new TextEncoder().encode(OBFUSCATION_KEY);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  const b64 =
    typeof btoa !== "undefined"
      ? btoa(bin)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "====".slice(s.length % 4);
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** `kind:id` XOR'd with repeating key, then base64url. */
export function encodeUrlId(kind: UrlIdKind, id: number): string {
  if (!Number.isFinite(id) || id <= 0) throw new Error("Invalid id");
  const plain = `${kind}:${Math.floor(id)}`;
  const key = obfuscationKeyBytes();
  const enc = new TextEncoder().encode(plain);
  const out = new Uint8Array(enc.length);
  for (let i = 0; i < enc.length; i++) {
    out[i] = enc[i]! ^ key[i % key.length]!;
  }
  return bytesToBase64Url(out);
}

export function decodeUrlId(
  token: string,
): { kind: UrlIdKind; id: number } | null {
  try {
    const raw = base64UrlToBytes(token.trim());
    if (raw.length === 0) return null;
    const key = obfuscationKeyBytes();
    const dec = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      dec[i] = raw[i]! ^ key[i % key.length]!;
    }
    const s = new TextDecoder().decode(dec);
    const m = /^(blog|article):(\d+)$/.exec(s);
    if (!m) return null;
    const id = Number(m[2]);
    if (!Number.isFinite(id) || id <= 0) return null;
    return { kind: m[1] as UrlIdKind, id };
  } catch {
    return null;
  }
}

export function encodeBlogIdParam(id: number): string {
  return encodeURIComponent(encodeUrlId("blog", id));
}

export function encodeArticleIdParam(id: number): string {
  return encodeURIComponent(encodeUrlId("article", id));
}

export function decodeBlogIdToken(
  token: string | null | undefined,
): number | null {
  const decoded = decodeUrlId(String(token ?? "").trim());
  return decoded?.kind === "blog" ? decoded.id : null;
}

export function decodeArticleIdToken(
  token: string | null | undefined,
): number | null {
  const decoded = decodeUrlId(String(token ?? "").trim());
  return decoded?.kind === "article" ? decoded.id : null;
}

export function resolveBlogIdParam(
  value: string | null | undefined,
  options: { allowLegacyNumeric?: boolean } = {},
): number {
  const token = String(value ?? "").trim();
  const decoded = decodeBlogIdToken(token);
  if (decoded) return decoded;

  if (options.allowLegacyNumeric === false) return 0;

  const legacyId = Number(token);
  return Number.isFinite(legacyId) && legacyId > 0 ? legacyId : 0;
}

export function resolveArticleIdParam(
  value: string | null | undefined,
  options: { allowLegacyNumeric?: boolean } = {},
): number {
  const token = String(value ?? "").trim();
  const decoded = decodeArticleIdToken(token);
  if (decoded) return decoded;

  if (options.allowLegacyNumeric === false) return 0;

  const legacyId = Number(token);
  return Number.isFinite(legacyId) && legacyId > 0 ? legacyId : 0;
}
