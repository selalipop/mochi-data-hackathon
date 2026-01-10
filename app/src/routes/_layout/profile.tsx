import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_layout/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  return (
    <div className="py-8">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Profile</h1>
      <p className="mt-4 text-gray-600 dark:text-gray-400">
        Your profile information will appear here.
      </p>
    </div>
  );
}
