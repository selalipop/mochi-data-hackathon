import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";
import { lazy, type ReactNode } from "react";
import appCss from "@/styles/globals.css?url";

const Providers = lazy(() => import("@/lib/client/providers"));

/**
 * Fixes a UX issue: redirect page loads a ton of JS that isn't needed.
 * Routes here don't load the Providers component, reducing JS payload.
 */
const SKIP_PROVIDERS = ["/auth/redirect"];

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { title: "Spellbound" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const routeSkipsProviders = SKIP_PROVIDERS.includes(pathname);

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body
        className="antialiased font-sans"
        style={{
          overscrollBehaviorY: "none",
        }}
      >
        <Shell>
          {routeSkipsProviders ? (
            <Outlet />
          ) : (
            <Providers>
              <Outlet />
            </Providers>
          )}
        </Shell>
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white px-4 dark:bg-black dark">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-gray-900 dark:text-white">404</h1>
        <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">Page not found</p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-full bg-blue-600 px-6 py-3 font-medium text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex h-dvh flex-col"
      style={{
        paddingTop: "var(--safe-area-top)",
        paddingBottom: "var(--safe-area-bottom)",
        paddingLeft: "var(--safe-area-left)",
        paddingRight: "var(--safe-area-right)",
      }}
    >
      {children}
    </div>
  );
}
