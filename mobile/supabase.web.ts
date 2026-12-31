
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  "https://wnjxfwqvxwxnksbyvvug.supabase.co";

const SUPABASE_ANON_KEY =
  "sb_publishable_weQHFJ5OcI1YB0Xc04ubsg_F_8AMzoS";

// During static rendering, window is unavailable.
// In the browser, use localStorage to persist the session.
const webStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (typeof window === "undefined") {
      return null;
    }

    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },

  setItem: async (
    key: string,
    value: string
  ): Promise<void> => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Storage may be unavailable in restricted browsers.
    }
  },

  removeItem: async (key: string): Promise<void> => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage may be unavailable in restricted browsers.
    }
  },
};

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      storage: webStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
