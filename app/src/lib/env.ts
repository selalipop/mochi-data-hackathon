import { parseEnv } from "@selaliadobor/znv/compat";
import { createIsomorphicFn } from "@tanstack/react-start";
import { z } from "zod/v4";

const buildServerEnv = createIsomorphicFn()
  .server(() =>
    parseEnv(process.env, {
      POSTGRES_URL: z.string(),
      NODE_ENV: z.enum(["development", "testing", "production"]).default("development"),
      IMPERSONATED_USER: z.coerce.number().optional(),
      DB_LOGGING: z.boolean().default(false),
      DB_LOGGING_TO_DISK: z.boolean().default(false),
      DD_LOGS_INJECTION: z.boolean().default(false),
      VERCEL_URL: z.string().optional(),
      RENDER_INTERNAL_HOSTNAME: z.string().optional(),
      BASE_URL: z.string().optional(),
      SUPABASE_JWT_SECRET: z.string(),
      VITE_SUPABASE_URL: z.string(),
      VITE_SUPABASE_ANON_KEY: z.string(),
      PORT: z.number().optional(),
    }),
  )
  .client(() => {
    return {} as never;
  });

export const serverEnv = buildServerEnv();

export const clientEnv = parseEnv(import.meta.env, {
  VITE_SUPABASE_URL: z.string(),
  VITE_SUPABASE_ANON_KEY: z.string(),
  VITE_VERCEL_URL: z.string().optional(),
  VITE_RENDER_INTERNAL_HOSTNAME: z.string().optional(),
  PORT: z.number().optional(),
});
