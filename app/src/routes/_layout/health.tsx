import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useSupabase } from "@/lib/auth/clientSupabase";
import { orpc } from "@/lib/orpc/query";

export const Route = createFileRoute("/_layout/health")({
  component: HealthPage,
});

function HealthPage() {
  const { data, error, isLoading } = useQuery(orpc.health.queryOptions());
  const supabase = useSupabase();
  const { data: user } = useQuery({
    queryKey: ["user"],
    queryFn: () => supabase.auth.getUser(),
  });
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Health Check</h1>
        {data && <p className="mt-4 text-green-600">Status: {data.status}</p>}
        {error && <p className="mt-4 text-red-600">Error: {error.message}</p>}
        {isLoading && <p className="mt-4 text-gray-500">Loading...</p>}
        {user && <p className="mt-4 text-green-600">User: {user.data.user?.email}</p>}
      </div>
    </div>
  );
}
