import type { User } from '@/types/ui/user';

/** Parse comma-separated portal user ids from env. */
export function parseAdminUserIds(raw?: string): Set<string> {
  const ids = new Set<string>();
  for (const part of String(raw ?? '').split(',')) {
    const id = part.trim();
    if (id) ids.add(id);
  }
  return ids;
}

/** Resolve allowlist from public + server-only env (server wins when merged). */
export function getAdminUserAllowlist(): Set<string> {
  const publicIds = process.env.NEXT_PUBLIC_ADMIN_USER_IDS ?? '';
  const serverIds = process.env.ADMIN_USER_IDS ?? '';
  const merged = [publicIds, serverIds].filter(Boolean).join(',');
  return parseAdminUserIds(merged);
}

function matchesAllowlistId(
  user: User,
  allowlist: Set<string>,
): boolean {
  const candidates = [
    user.userId != null ? String(user.userId) : '',
    user.my_bharat_id?.trim() ?? '',
  ].filter(Boolean);

  return candidates.some((id) => allowlist.has(id));
}

/**
 * True when the signed-in user may access `(moderation)` routes (pending/approved/featured/review).
 * Author routes (my-stories, create-written-story, etc.) only require login.
 * Non-admins on moderation routes are redirected to Yuva `/pages/error_msg/8`.
 * On localhost with an empty allowlist, any authenticated user is allowed (dev only).
 */
export function isAdminUser(
  user: User | null | undefined,
  allowlist: Set<string> = getAdminUserAllowlist(),
): boolean {
  if (!user) return false;

  if (allowlist.size === 0) {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      return host === 'localhost' || host === '127.0.0.1';
    }
    return false;
  }

  return matchesAllowlistId(user, allowlist);
}
