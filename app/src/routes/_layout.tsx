import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/ui/app-shell/AppShell";

export const Route = createFileRoute("/_layout")({
  component: LayoutShell,
  notFoundComponent: LayoutNotFound,
});

function LayoutShell() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

function LayoutNotFound() {
  return (
    <AppShell>
      <div className="flex flex-1 items-center justify-center px-4 py-16">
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
    </AppShell>
  );
}
