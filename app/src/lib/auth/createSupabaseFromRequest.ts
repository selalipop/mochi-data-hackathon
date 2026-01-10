import { createServerClient } from "@supabase/ssr";
import type { CookieAdapter } from "../../backend/services/auth/cookieAdapter";
import { serverEnv } from "../env";

/**
 * Creates a Supabase client from a Web Request object.
 * This is used in TanStack Start server routes.
 */

export function createSupabaseFromRequest(cookieAdapter: CookieAdapter) {
  console.log("serverEnv", serverEnv.VITE_SUPABASE_URL, serverEnv.VITE_SUPABASE_ANON_KEY);
  return createServerClient(serverEnv.VITE_SUPABASE_URL, serverEnv.VITE_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return Object.entries(cookieAdapter.getAll()).map(([name, value]) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieAdapter.set(name, value, options);
        });
      },
    },
  });
}
