import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_layout/my-stories")({
  component: MyStoriesPage,
});

function MyStoriesPage() {
  return (
    <div className="py-8">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">My Stories</h1>
      <p className="mt-4 text-gray-600 dark:text-gray-400">Your stories will appear here.</p>
    </div>
  );
}
