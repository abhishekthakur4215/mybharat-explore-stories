import Cookies from "js-cookie";

/** `user_type` or `type` from getYouthProfile / youth profile payload. */
export function youthProfileUserType(profile: unknown): number {
  if (!profile || typeof profile !== "object") return 0;
  const p = profile as { user_type?: number | string; type?: number | string };
  const n = Number(p.user_type ?? p.type ?? 0);
  return Number.isFinite(n) ? n : 0;
}

type UserTypeGuardOptions = {
  currentUserType?: number | null;
  requiredUserType: number;
  logoutRedirectUrl: string;
  cookiesToClear?: string[];
};

/**
 * Enforces route-level access by user type and handles unauthorized sessions.
 * Returns true when access is allowed; otherwise clears auth cookies and redirects.
 */
export function enforceUserTypeAccess({
  currentUserType,
  requiredUserType,
  logoutRedirectUrl,
  cookiesToClear = ["token", "encryptId", "user"],
}: UserTypeGuardOptions): boolean {
  const isAllowed = currentUserType === requiredUserType;

  if (isAllowed) return true;

  cookiesToClear.forEach((cookieName) => Cookies.remove(cookieName));
  window.location.href = logoutRedirectUrl;
  return false;
}
