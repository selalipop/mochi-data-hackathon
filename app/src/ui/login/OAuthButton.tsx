import { Button, Spinner } from "@heroui/react";
import type { ReactNode } from "react";

interface OAuthButtonProps {
  icon: ReactNode;
  children: ReactNode;
  onPress: () => void;
  isLoading?: boolean;
  isDisabled?: boolean;
}

export function OAuthButton({
  icon,
  children,
  onPress,
  isLoading = false,
  isDisabled = false,
}: OAuthButtonProps) {
  return (
    <Button
      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-surface-foreground font-medium text-surface transition-colors hover:bg-surface-foreground/90"
      style={{ width: "100%" }}
      onPress={onPress}
      isDisabled={isDisabled || isLoading}
      isPending={isLoading}
    >
      {({ isPending }) => (
        <>
          {isPending ? (
            <Spinner color="current" size="sm" />
          ) : (
            <span className="text-xl">{icon}</span>
          )}
          <span>{children}</span>
        </>
      )}
    </Button>
  );
}
