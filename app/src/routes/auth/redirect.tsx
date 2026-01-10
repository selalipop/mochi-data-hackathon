import { Spinner } from "@heroui/react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect } from "react";
import z from "zod";

const searchParams = z.object({
  target: z.string().optional(),
  error_description: z.string().optional(),
});

export const Route = createFileRoute("/auth/redirect")({
  validateSearch: (search) => searchParams.parse(search),
  component: RedirectAfterSignIn,
});

const ERROR_REDIRECT_DELAY_MS = 3000;
const FALLBACK_REDIRECT_DELAY_MS = 5000;

function RedirectAfterSignIn() {
  const { target, error_description } = useSearch({ from: "/auth/redirect" });
  const destination = target || "/";

  useEffect(() => {
    if (!error_description || typeof window === "undefined") return;

    const timer = setTimeout(() => {
      window.location.href = destination;
    }, ERROR_REDIRECT_DELAY_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [error_description, destination]);

  useEffect(() => {
    if (error_description || typeof window === "undefined") {
      return;
    }

    window.location.href = destination;

    const fallbackTimer = setTimeout(() => {
      window.location.href = destination;
    }, FALLBACK_REDIRECT_DELAY_MS);

    return () => {
      clearTimeout(fallbackTimer);
    };
  }, [error_description, destination]);

  if (error_description) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6">
        <p className="text-foreground">Sign in failed: {error_description}</p>
        <a href={destination} className="text-sm text-link underline">
          Click here to continue
        </a>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6">
      <Spinner size="lg" />
      <p className="text-foreground">Signing you in...</p>
      <a href={destination} className="text-sm text-muted underline">
        Click here if not redirected
      </a>
    </div>
  );
}
