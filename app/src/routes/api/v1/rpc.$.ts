import { onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { createFileRoute } from "@tanstack/react-router";
import { deleteCookie, getCookie, getCookies, setCookie } from "@tanstack/react-start/server";
import type { CookieAdapter } from "@/backend/services/auth/cookieAdapter";
import { router } from "@/lib/orpc/router";

const orpcHandler = new RPCHandler(router, {
  interceptors: [
    onError((error) => {
      console.error(error);
    }),
  ],
});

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

export const Route = createFileRoute("/api/v1/rpc/$")({
  server: {
    handlers: {
      ANY: async ({ request }) => {
        const { response } = await orpcHandler.handle(request, {
          prefix: "/api/v1/rpc",
          context: { cookieAdapter },
        });

        return response ?? new Response("Not Found", { status: 404 });
      },
    },
  },
});
