import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_chat-layout")({
  component: ChatLayoutShell,
  notFoundComponent: ChatNotFound,
});

/**
 * Dedicated full-screen chat layout without bottom navigation.
 * Provides a clean, immersive chat experience.
 */
function ChatLayoutShell() {
  return (
    <div className="flex h-full w-full flex-col bg-background">
      <Outlet />
    </div>
  );
}

function ChatNotFound() {
  return (
    <div className="flex h-full items-center justify-center px-4">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-foreground">404</h1>
        <p className="mt-4 text-lg text-foreground-500">Chat not found</p>
        <Link
          to="/chats"
          className="mt-6 inline-block rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground transition-colors hover:opacity-90"
        >
          Back to chats
        </Link>
      </div>
    </div>
  );
}
