import { createFileRoute } from "@tanstack/react-router";
import { deleteCookie, getCookie, getCookies, setCookie } from "@tanstack/react-start/server";
import type { CookieAdapter } from "@/backend/services/auth/cookieAdapter";
import { createSupabaseFromRequest } from "@/lib/auth/createSupabaseFromRequest";
import { serverLogger } from "@/lib/logger";

const cookieAdapter: CookieAdapter = {
  getAll: () => getCookies(),
  get: (name: string) => getCookie(name),
  set: (name: string, value: string, options?: { maxAge?: number }) => {
    setCookie(name, value, options);
  },
  delete: (name: string) => {
    deleteCookie(name);
  },
};

export const Route = createFileRoute("/api/v1/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const next = url.searchParams.get("next") ?? "/";
        const origin = url.origin;

        // Debug: log all cookies
        const allCookies = getCookies();
        serverLogger.debug("all cookies in callback:", { cookies: allCookies });
        serverLogger.debug("callback request", {
          referer: request.headers.get("referer"),
          purpose: request.headers.get("purpose"), // Chrome sends this for prefetch
          secFetchDest: request.headers.get("sec-fetch-dest"),
          secFetchMode: request.headers.get("sec-fetch-mode"),
        });
        // Look for the PKCE verifier cookie (usually starts with sb-)
        const pkceVerifier = Object.entries(allCookies).find(
          ([key]) => key.includes("code-verifier") || key.includes("pkce"),
        );
        serverLogger.debug("PKCE verifier cookie:", { pkceVerifier });
        if (!code) {
          serverLogger.error("no code found in callback", { url, next, origin });
          return new Response(null, {
            status: 302,
            headers: { Location: `${origin}/` },
          });
        }
        const supabase = createSupabaseFromRequest(cookieAdapter);

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) {
          serverLogger.debug("sending redirect to next", { next });

          serverLogger.debug("Session already exists, skipping code exchange");
          return new Response(null, {
            status: 302,
            headers: { Location: next },
          });
        }

        const { error } = await supabase.auth.exchangeCodeForSession(code);

        if (error) {
          serverLogger.error("failed to exchange code for session", {
            url,
            code,
            next,
            origin,
            error,
          });
          serverLogger.debug("sending redirect to origin", { origin });

          return new Response(null, {
            status: 302,
            headers: { Location: `${origin}/` },
          });
        }
        serverLogger.debug("sending redirect to", { next });
        return new Response(null, {
          status: 302,
          headers: { Location: next },
        });
      },
    },
  },
});
