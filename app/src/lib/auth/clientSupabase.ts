import { createBrowserClient } from "@supabase/ssr";
import { clientEnv } from "../env";

export function useSupabase() {
  return createBrowserClient(clientEnv.VITE_SUPABASE_URL, clientEnv.VITE_SUPABASE_ANON_KEY); // Cached internally
}
