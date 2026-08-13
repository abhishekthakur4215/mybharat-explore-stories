export type User = {
  name: string;
  screen_name?: string;
  profile_pic?: string | null;
  type: number;
  logoImage?: string;
  isAadharAuthenticated?: number;
  userEmail?: string;
  userId?: number;
  email_verification?: string;
  address?: string;
  address2?: string;
  city?: string;
  city_id?: string | number;
  district?: string;
  district_id?: string | number;
  state?: string;
  state_id?: string | number;
  country_id?: string | number;
  my_bharat_id?: string;
  /** From youth profile (e.g. `gender`, `user_gender`); used for default author avatar. */
  gender?: string | number | null;
  org_name?: string;
  register_as?: string | null;
  org_type?: string | "Government" | "Private" | "NGO" | "Other" | null;
};

export type YouthProfile = NonNullable<
  Awaited<ReturnType<typeof import("@/services/user.service").getYouthProfile>>
>;

export type LoginOptions = {
  /** When set, `login` maps this value and skips calling getYouthProfile again. */
  youthProfile?: YouthProfile;
};

export type AppContextType = {
  isLogin: boolean;
  login: (options?: LoginOptions) => void | Promise<void>;
  logout: () => void;
  user: User | null;
  isLoading: boolean;
};
