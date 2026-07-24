"use client";
import { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Cookies from "js-cookie";
import { getYouthProfile } from "@/services/user.service";
import { baseUrl, successStoriesHomeUrl } from "@/constants/constants";
import { AppContextType, LoginOptions, User } from "@/types/ui/user";
import { mapYouthProfileToUser } from "@/utils/mapYouthProfileToUser";

const AppContext = createContext<AppContextType | null>(null);

/** Platform logout lives on the main MY Bharat host, not this Next app. */
function isLocalOrUnsetBaseUrl(url: string): boolean {
  if (!url) return true;
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1";
  } catch {
    return true;
  }
}

function redirectToPlatformLogout() {
  if (baseUrl && !isLocalOrUnsetBaseUrl(baseUrl)) {
    window.location.href = `${baseUrl.replace(/\/$/, "")}/users/check_user_logout`;
    return;
  }
  // Local preview: stay on Success Stories landing (includes basePath).
  window.location.href = successStoriesHomeUrl();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isLogin, setIsLogin] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  /** false by default so guest Sign In/Register render in SSR (CSP-safe). */
  const [isLoading, setIsLoading] = useState(false);
  const pathname = usePathname();

  const publicRoutes = [
    "/",
    "/blog",
    "/users/check_user_logout",
  ];

  useEffect(() => {
    const token = Cookies.get("token");
    if (!token) {
      setIsLogin(false);
      setUser(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    void login();
    // Mount-once session bootstrap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(options?: LoginOptions) {
    try {
      const token = Cookies.get("token");
      if (!token) {
        setIsLogin(false);
        setUser(null);
        setIsLoading(false);
        return;
      }

      let resUser: Awaited<ReturnType<typeof getYouthProfile>>;
      if (options?.youthProfile !== undefined) {
        resUser = options.youthProfile as Awaited<
          ReturnType<typeof getYouthProfile>
        >;
      } else {
        resUser = await getYouthProfile();
      }

      if (resUser) {
        const mappedUser = mapYouthProfileToUser(resUser);
        // Do not log mappedUser — it contains name, email, address, my_bharat_id
        // and other PII that must not appear in the console or error reporters.
        setUser(mappedUser);
        setIsLogin(true);
      } else {
        setIsLogin(false);
        setIsLoading(false);
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status === 401) {
        const isPublicRoute = publicRoutes.some((route) =>
          route === "/" ? pathname === "/" : pathname.startsWith(route),
        );
        if (!isPublicRoute) {
          redirectToPlatformLogout();
        }
      }
    } finally {
      setIsLoading(false);
    }
  }

  function logout() {
    Cookies.remove("token");
    Cookies.remove("user");
    setIsLogin(false);
    setUser(null);
    redirectToPlatformLogout();
  }

  return (
    <AppContext.Provider value={{ isLogin, login, logout, user, isLoading }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
