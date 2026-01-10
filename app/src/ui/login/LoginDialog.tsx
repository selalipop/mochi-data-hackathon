import { AppleIcon } from "@/ui/icons/AppleIcon";
import { GoogleIcon } from "@/ui/icons/GoogleIcon";
import { SpellboundLogo } from "@/ui/icons/SpellboundLogo";
import { CoverMarquee } from "./CoverMarquee";
import { Divider } from "./Divider";
import { MagicLinkButton } from "./MagicLinkButton";
import { MagicLinkInput } from "./MagicLinkInput";
import { OAuthButton } from "./OAuthButton";

interface LoginDialogProps {
  email: string;
  onEmailChange: (email: string) => void;
  onMagicLink: () => void;
  onGoogleSignIn: () => void;
  onAppleSignIn: () => void;
  loadingProvider: "google" | "apple" | "magic-link" | null;
  isLoading: boolean;
}

export function LoginDialog({
  email,
  onEmailChange,
  onMagicLink,
  onGoogleSignIn,
  onAppleSignIn,
  loadingProvider,
  isLoading,
}: LoginDialogProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-separator bg-background p-8 shadow-xl">
        {/* Header */}
        <div className="flex justify-center -mt-2">
          <SpellboundLogo className="w-60 h-20 text-foreground" />
        </div>

        {/* Cover Marquee - extends edge-to-edge past padding */}
        <div className="mt-6 -mx-8 w-[calc(100%+4rem)]">
          <CoverMarquee />
        </div>

        {/* Subheader */}
        <h2 className="mt-6 text-center font-serif text-2xl text-accent">
          Log in or create an account
        </h2>

        {/* OAuth Buttons - Side by Side */}
        <div className="mt-6 flex gap-3">
          <OAuthButton
            icon={<GoogleIcon />}
            onPress={onGoogleSignIn}
            isLoading={loadingProvider === "google"}
            isDisabled={isLoading}
          >
            Continue with Google
          </OAuthButton>
          <OAuthButton
            icon={<AppleIcon />}
            onPress={onAppleSignIn}
            isLoading={loadingProvider === "apple"}
            isDisabled={isLoading}
          >
            Continue with Apple
          </OAuthButton>
        </div>

        <div className="mt-4">
          <Divider />
        </div>

        {/* Magic Link Section */}
        <div className="mt-4 flex flex-col gap-3">
          <MagicLinkInput value={email} onChange={onEmailChange} />
          <MagicLinkButton
            onPress={onMagicLink}
            isLoading={loadingProvider === "magic-link"}
            isDisabled={isLoading || !email.trim()}
          >
            {loadingProvider === "magic-link" ? "Sending..." : "Send magic link"}
          </MagicLinkButton>
        </div>

        {/* Helper Text */}
        <p className="mt-4 text-center text-sm font-medium text-link">
          We&apos;ll email you a sign-in link.
        </p>

        {/* Footer Links */}
        <div className="mt-4 flex justify-center gap-8">
          <button type="button" className="text-sm font-medium text-link hover:underline">
            Create account
          </button>
          <button type="button" className="text-sm font-medium text-link hover:underline">
            Need help?
          </button>
        </div>
      </div>
    </div>
  );
}
