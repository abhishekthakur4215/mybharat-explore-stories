import type { User } from "@/types/ui/user";
import { youthProfileUserType } from "@/utils/userTypeAccessGuard";

/** Map `getYouthProfile` API payload → app `User` (single source for context + admin). */
export function mapYouthProfileToUser(resUser: unknown): User {
  const r = resUser as Record<string, unknown> & {
    first_name?: string;
    last_name?: string;
    screen_name?: string;
    id?: number;
    profile_pic?: string | null;
    profile_pic_path?: string;
    is_nsso_authenticated_for_elo?: number;
    user_email?: string;
    email_verification?: string;
    address?: string;
    address2?: string;
    city?: string;
    city_id?: string | number;
    state?: string;
    state_id?: string | number;
    country_id?: string | number;
    my_bharat_id?: string;
    org_name?: string;
    register_as?: string | null;
    org_type?: string | null;
  };

  const fullName = [r.first_name, r.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  const displayName =
    fullName || r.screen_name || r.first_name || "";
  const resolvedUserType = youthProfileUserType(resUser);
  const youthGender =
    r.gender ?? r.user_gender ?? r.sex ?? r.user_sex ?? null;

  return {
    name: displayName,
    screen_name: r.screen_name || displayName,
    profile_pic: (r.profile_pic as string | null | undefined) ?? "",
    type: Number.isFinite(resolvedUserType) ? resolvedUserType : 0,
    logoImage: (r.profile_pic_path as string | undefined) ?? "",
    isAadharAuthenticated: r.is_nsso_authenticated_for_elo as
      | number
      | undefined,
    userEmail: (r.user_email as string | undefined) ?? "",
    userId: r.id,
    email_verification: (r.email_verification as string | undefined) ?? "",
    address: (r.address as string | undefined) ?? "",
    address2: (r.address2 as string | undefined) ?? "",
    city: (r.city as string | undefined) ?? "",
    city_id: (r.city_id as string | number | undefined) ?? "",
    district: (r.district as string | undefined) ?? (r.city as string | undefined) ?? "",
    district_id: (r.district_id as string | number | undefined) ?? (r.city_id as string | number | undefined) ?? "",
    state: (r.state as string | undefined) ?? "",
    state_id: (r.state_id as string | number | undefined) ?? "",
    country_id: (r.country_id as string | number | undefined) ?? "",
    my_bharat_id: (r.my_bharat_id as string | undefined) ?? "",
    gender: youthGender as User["gender"],
    org_name: (r.org_name as string | undefined) ?? "",
    register_as: (r.register_as as string | null | undefined) ?? null,
    org_type: (r.org_type as User["org_type"]) ?? null,
  };
}
