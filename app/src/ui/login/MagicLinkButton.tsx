import { Button, Spinner } from "@heroui/react";
import type { ReactNode } from "react";

interface MagicLinkButtonProps {
  children: ReactNode;
  onPress: () => void;
  isLoading?: boolean;
  isDisabled?: boolean;
}

export function MagicLinkButton({
  children,
  onPress,
  isLoading = false,
  isDisabled = false,
}: MagicLinkButtonProps) {
  return (
    <Button
      className="button--magic-link h-12 w-full rounded-full text-base font-medium shadow-sm"
      onPress={onPress}
      isDisabled={isDisabled || isLoading}
      isPending={isLoading}
    >
      {({ isPending }) => (
        <>
          {isPending && <Spinner color="current" size="sm" />}
          <span>{children}</span>
        </>
      )}
    </Button>
  );
}
