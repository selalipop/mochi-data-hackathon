import { QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { useCapacitorDeepLinks } from "@/lib/capacitor/useCapacitorDeepLinks";
import { createQueryClient } from "@/lib/query/client";
import { DialogProvider } from "@/ui/dialog/DialogProvider";

export default function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => createQueryClient());

  useCapacitorDeepLinks();

  return (
    <QueryClientProvider client={queryClient}>
      <DialogProvider>{children}</DialogProvider>
    </QueryClientProvider>
  );
}
