import { AppleIcon } from "@/ui/icons/AppleIcon";
import { GoogleIcon } from "@/ui/icons/GoogleIcon";
import { SpellboundLogo } from "@/ui/icons/SpellboundLogo";
import { CoverMarquee } from "./CoverMarquee";
import { Divider } from "./Divider";
import { MagicLinkButton } from "./MagicLinkButton";
import { MagicLinkInput } from "./MagicLinkInput";
import { OAuthButton } from "./OAuthButton";

interface LoginFullscreenProps {
  email: string;
  onEmailChange: (email: string) => void;
  onMagicLink: () => void;
  onGoogleSignIn: () => void;
  onAppleSignIn: () => void;
  loadingProvider: "google" | "apple" | "magic-link" | null;
  isLoading: boolean;
}

export function LoginFullscreenDialog({
  email,
  onEmailChange,
  onMagicLink,
  onGoogleSignIn,
  onAppleSignIn,
  loadingProvider,
  isLoading,
}: LoginFullscreenProps) {
  return (
    <div className="flex-1 flex flex-col">
      {/* Title */}
      <div className="w-full flex flex-1 flex-col justify-center align-items-center items-center pt-8 xs:pt-4">
        <SpellboundLogo className="w-60 h-10 xs:w-65 xs:h-15  " />
      </div>
      <div className="flex-1 w-full">
        <div className="py-2 sm:py-8 flex-1 w-full">
          <CoverMarquee />
        </div>
      </div>
      {/* Form Content */}
      <div className="flex flex-col justify-end bg-background px-6 pb-6 md:pb-16">
        <div className="flex flex-col gap-5">
          {/* OAuth Buttons - Stacked */}
          <div className="flex flex-col gap-3">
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

          <Divider />

          {/* Magic Link Section */}
          <div className="flex flex-col gap-3">
            <MagicLinkInput value={email} onChange={onEmailChange} />
            <MagicLinkButton
              onPress={onMagicLink}
              isLoading={loadingProvider === "magic-link"}
              isDisabled={isLoading || !email.trim()}
            >
              {loadingProvider === "magic-link" ? "Sending..." : "Send magic link"}
            </MagicLinkButton>
          </div>

          {/* Footer Links */}
          <div className="mt-2 flex justify-between">
            <button type="button" className="text-sm font-medium text-link hover:underline">
              Create account
            </button>
            <button type="button" className="text-sm font-medium text-link hover:underline">
              Trouble signing in?
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
