import Cookies from "js-cookie";
import axios from "axios";
import { YOUTH_PROFILE_API_URL } from "@/constants/constants";

let profilePromise: Promise<unknown | null> | null = null;

async function fetchYouthProfile(): Promise<unknown | null> {
  try {
    const token = Cookies.get("token");

    const res = await axios.post(
      YOUTH_PROFILE_API_URL,
      {},
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        timeout: 20_000,
      },
    );
    return res.data.data;
  } catch (error: unknown) {
    const axiosErr = error as {
      response?: { status?: number };
      message?: string;
    };
    if (axiosErr?.response?.status === 401) {
      throw error;
    } else {
      const status = axiosErr?.response?.status;
      const message =
        typeof axiosErr?.message === "string" ? axiosErr.message : "Unknown error";
      console.error("Error fetching user profile", { status, message });
    }
    return null;
  }
}

/** Cached in-flight request so AppProvider + route layouts share one network call. */
export const getYouthProfile = async () => {
  if (!profilePromise) {
    profilePromise = fetchYouthProfile().finally(() => {
      profilePromise = null;
    });
  }
  return profilePromise;
};
