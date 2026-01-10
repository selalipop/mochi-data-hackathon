import { convexQuery, useConvexMutation } from "@convex-dev/react-query";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "convex/_generated/api";
import type { Id } from "convex/_generated/dataModel";
import { useSupabase } from "@/lib/auth/clientSupabase";

interface SupabaseUser {
  id: string;
  email?: string;
  user_metadata?: {
    name?: string;
    avatar_url?: string;
    full_name?: string;
  };
}

interface ConvexUser {
  _id: Id<"users">;
  externalId: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
  createdAt: number;
  updatedAt: number;
}

interface UseCurrentUserResult {
  /** The Supabase auth user */
  supabaseUser: SupabaseUser | null;
  /** The Convex user record (created automatically) */
  convexUser: ConvexUser | null;
  /** The Convex user ID for use in queries */
  userId: Id<"users"> | null;
  /** Loading state - true while fetching auth or Convex user */
  isLoading: boolean;
  /** Error if auth or Convex user creation failed */
  error: Error | null;
}

/**
 * Hook to get the current user from Supabase auth and ensure
 * a corresponding Convex user record exists.
 *
 * This hook:
 * 1. Gets the Supabase auth session
 * 2. Creates/gets a Convex user record with the Supabase ID as externalId
 * 3. Returns both the Supabase user and Convex user data
 */
export function useCurrentUser(): UseCurrentUserResult {
  const supabase = useSupabase();
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<Error | null>(null);

  // Get Supabase user on mount
  useEffect(() => {
    let mounted = true;

    async function getUser() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!mounted) return;

        if (error) {
          setAuthError(error);
          setSupabaseUser(null);
        } else {
          setSupabaseUser(data.user);
        }
      } catch (err) {
        if (!mounted) return;
        setAuthError(err instanceof Error ? err : new Error("Auth failed"));
      } finally {
        if (mounted) {
          setAuthLoading(false);
        }
      }
    }

    getUser();

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setSupabaseUser(session?.user ?? null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  // Get or create Convex user when we have a Supabase user
  const getOrCreateMutation = useMutation({
    mutationFn: useConvexMutation(api.users.getOrCreate),
  });

  // Trigger Convex user creation when Supabase user is available
  useEffect(() => {
    if (supabaseUser && !getOrCreateMutation.data && !getOrCreateMutation.isPending) {
      const name =
        supabaseUser.user_metadata?.full_name ?? supabaseUser.user_metadata?.name;
      const avatarUrl = supabaseUser.user_metadata?.avatar_url;

      getOrCreateMutation.mutate({
        externalId: supabaseUser.id,
        ...(supabaseUser.email ? { email: supabaseUser.email } : {}),
        ...(name ? { name } : {}),
        ...(avatarUrl ? { avatarUrl } : {}),
      });
    }
  }, [supabaseUser, getOrCreateMutation]);

  // Query the Convex user once we have the ID
  const convexUserQuery = useQuery(
    convexQuery(
      api.users.get,
      getOrCreateMutation.data ? { id: getOrCreateMutation.data } : "skip"
    )
  );

  const isLoading =
    authLoading ||
    (!!supabaseUser && getOrCreateMutation.isPending) ||
    (!!getOrCreateMutation.data && convexUserQuery.isLoading);

  const error =
    authError ?? getOrCreateMutation.error ?? convexUserQuery.error ?? null;

  return {
    supabaseUser,
    convexUser: (convexUserQuery.data as ConvexUser | undefined) ?? null,
    userId: getOrCreateMutation.data ?? null,
    isLoading,
    error: error instanceof Error ? error : error ? new Error(String(error)) : null,
  };
}
