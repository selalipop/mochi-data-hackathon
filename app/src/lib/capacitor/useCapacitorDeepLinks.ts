import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { InAppBrowser } from "@capacitor/inappbrowser";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect } from "react";
import { useSupabase } from "@/lib/auth/clientSupabase";

async function handleAuth(parsedUrl: URL, supabase: SupabaseClient) {
  if (parsedUrl.pathname !== "/callback") {
    console.error("[DeepLinks] Unexpected auth URL:", parsedUrl);
    return;
  }

  const code = parsedUrl.searchParams.get("code");
  const next = parsedUrl.searchParams.get("next") ?? "/";
  console.debug("[DeepLinks] Code:", code);
  console.debug("[DeepLinks] Next:", next);
  if (!code) {
    console.error("[DeepLinks] No code found in callback URL");
    InAppBrowser.close()
      .then(() => {
        window.location.href = next;
      })
      .catch((error: unknown) => {
        console.error("[DeepLinks] Failed to close in-app browser:", error);
        window.location.href = next;
      });
    return;
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("[DeepLinks] Failed to exchange code for session:", error);
  }
  InAppBrowser.close()
    .then(() => {
      //TODO: Display a dialog about the error
      window.location.href = next;
    })
    .catch((error: unknown) => {
      console.error("[DeepLinks] Failed to close in-app browser:", error);
      window.location.href = next;
    });
}

export function useCapacitorDeepLinks() {
  const supabase = useSupabase();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    const listener = App.addListener("appUrlOpen", ({ url }) => {
      const parsedUrl = new URL(url);
      console.debug("[DeepLinks] URL opened:", url);

      switch (parsedUrl.hostname) {
        case "auth":
          void handleAuth(parsedUrl, supabase);
          break;
        default:
          console.debug("[DeepLinks] Unrecognized hostname:", parsedUrl.hostname);
          break;
      }
    });

    return () => {
      void listener.then((handle) => handle.remove());
    };
  }, [supabase]);
}
