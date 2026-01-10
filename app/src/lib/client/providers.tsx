import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConvexQueryClient } from "@convex-dev/react-query";
import { ConvexProvider } from "convex/react";
import { type ReactNode, useState } from "react";
import { useCapacitorDeepLinks } from "@/lib/capacitor/useCapacitorDeepLinks";
import { DialogProvider } from "@/ui/dialog/DialogProvider";

function createConvexQueryClient() {
  const convexUrl = import.meta.env.VITE_CONVEX_URL;
  if (!convexUrl) {
    throw new Error("Missing VITE_CONVEX_URL environment variable");
  }

  const convexQueryClient = new ConvexQueryClient(convexUrl);

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        queryKeyHashFn: convexQueryClient.hashFn(),
        queryFn: convexQueryClient.queryFn(),
      },
    },
  });

  convexQueryClient.connect(queryClient);

  return { queryClient, convexQueryClient };
}

export default function Providers({ children }: { children: ReactNode }) {
  const [{ queryClient, convexQueryClient }] = useState(
    createConvexQueryClient
  );

  useCapacitorDeepLinks();

  return (
    <ConvexProvider client={convexQueryClient.convexClient}>
      <QueryClientProvider client={queryClient}>
        <DialogProvider>{children}</DialogProvider>
      </QueryClientProvider>
    </ConvexProvider>
  );
}
