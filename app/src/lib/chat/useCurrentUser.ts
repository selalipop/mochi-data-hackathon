import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/lib/orpc/query";

interface User {
  id: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}

interface UseCurrentUserResult {
  user: User | null;
  userId: string | null;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Hook to get the current user from MongoDB via oRPC.
 * For local development, returns the hardcoded dev user.
 */
export function useCurrentUser(): UseCurrentUserResult {
  const userQuery = useQuery(orpc.user.getUser.queryOptions());

  return {
    user: userQuery.data ?? null,
    userId: userQuery.data?.id ?? null,
    isLoading: userQuery.isLoading,
    error: userQuery.error ?? null,
  };
}
