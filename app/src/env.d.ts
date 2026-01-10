/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_CONVEX_URL: string;
  readonly VITE_SPA_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
