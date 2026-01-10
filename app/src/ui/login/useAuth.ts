import { Capacitor } from "@capacitor/core";
import { InAppBrowser } from "@capacitor/inappbrowser";
import { useCallback, useState } from "react";
import { useSupabase } from "@/lib/auth/clientSupabase";
import { useDialog } from "../dialog/useDialog";

type AuthProvider = "google" | "apple" | "magic-link" | null;

const LOADING_DURATION_MS = 1500;

function getRedirect(next?: string) {
  const targetUrl = next ?? "/";

  if (Capacitor.isNativePlatform()) {
    return `com.spellbound.app://auth/callback?next=${encodeURIComponent(targetUrl)}`;
  }

  return `${window.location.origin}/api/v1/auth/callback?next=${encodeURIComponent(targetUrl)}`;
}
export function useAuth({ targetUrl }: { targetUrl?: string }) {
  const dialog = useDialog();
  const supabase = useSupabase();
  const [loadingProvider, setLoadingProvider] = useState<AuthProvider>(null);
  const simulateAuth = useCallback((provider: AuthProvider) => {
    setLoadingProvider(provider);
    setTimeout(() => {
      setLoadingProvider(null);
    }, LOADING_DURATION_MS);
  }, []);

  const signInWithGoogle = useCallback(() => {
    simulateAuth("google");
    const redirectUrl = getRedirect(targetUrl);
    void supabase.auth
      .signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      })
      .then(({ data, error }) => {
        if (error) {
          void dialog.alert({
            title: "Error signing in with Google",
            message: error.message,
          });
          return;
        }
        if (data.url) {
          if (Capacitor.isNativePlatform()) {
            void InAppBrowser.openInExternalBrowser({
              url: data.url,
            }).catch((error: unknown) => {
              console.error("Error opening external browser:", error);
              void dialog.alert({
                title: "Failed to login",
                message: "Sorry we're having an internal issue, please contact support.",
              });
            });
          } else {
            window.location.href = data.url;
          }
        } else {
          void dialog.alert({
            title: "Error signing in with Google",
            message: "We're having an internal issue, please contact support.",
          });
        }
      });
  }, [simulateAuth, supabase, dialog, targetUrl]);

  const signInWithApple = useCallback(() => {
    simulateAuth("apple");

    void dialog
      .alert({
        title: "Apple Sign In",
        message: "Sign in with Apple",
      })
      .then(() => {
        console.log("Apple Sign In");
      });
  }, [simulateAuth, dialog]);

  const signInWithMagicLink = useCallback(
    (_email: string) => {
      simulateAuth("magic-link");
    },
    [simulateAuth],
  );

  return {
    loadingProvider,
    isLoading: loadingProvider !== null,
    signInWithGoogle,
    signInWithApple,
    signInWithMagicLink,
  };
}
