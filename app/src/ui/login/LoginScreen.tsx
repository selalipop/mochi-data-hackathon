import { useState } from "react";
import { LoginDialog } from "./LoginDialog";
import { LoginFullscreenDialog } from "./LoginFullscreen";
import { useAuth } from "./useAuth";

export function LoginScreen({ targetUrl }: { targetUrl: string }) {
  const { loadingProvider, isLoading, signInWithGoogle, signInWithApple, signInWithMagicLink } =
    useAuth({ targetUrl });
  const [email, setEmail] = useState("");

  const handleMagicLink = () => {
    if (!email.trim()) return;
    signInWithMagicLink(email);
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Mobile */}
      <div className="flex-1 flex flex-col sm:hidden">
        <LoginFullscreenDialog
          email={email}
          onEmailChange={setEmail}
          onMagicLink={handleMagicLink}
          onGoogleSignIn={signInWithGoogle}
          onAppleSignIn={signInWithApple}
          loadingProvider={loadingProvider}
          isLoading={isLoading}
        />
      </div>

      {/* Desktop/Tablet */}
      <div className="hidden sm:block">
        <LoginDialog
          email={email}
          onEmailChange={setEmail}
          onMagicLink={handleMagicLink}
          onGoogleSignIn={signInWithGoogle}
          onAppleSignIn={signInWithApple}
          loadingProvider={loadingProvider}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
