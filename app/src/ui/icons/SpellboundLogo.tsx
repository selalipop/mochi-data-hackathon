import { cn } from "@heroui/react";
import Logo from "@/assets/spellbound_logo.svg?react";

interface SpellboundLogoProps {
  className?: string;
}

export function SpellboundLogo({ className }: SpellboundLogoProps) {
  return <Logo className={cn("pl-3", className)} aria-label="Spellbound" />;
}
