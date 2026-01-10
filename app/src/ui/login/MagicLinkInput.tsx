import { Input } from "@heroui/react";

interface MagicLinkInputProps {
  value: string;
  onChange: (value: string) => void;
}

export function MagicLinkInput({ value, onChange }: MagicLinkInputProps) {
  return (
    <Input
      type="email"
      placeholder="Email for magic link"
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      style={{
        fontSize: "16px",
      }}
      className="h-12 rounded-xl border border-border bg-transparent px-4 text-foreground shadow-sm placeholder:text-muted hover:border-link/60 focus-within:border-link"
    />
  );
}
