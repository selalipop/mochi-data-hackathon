import type { ReactNode } from "react";
import { Header } from "./Header";
import { MobileBottomNav } from "./MobileBottomNav";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div
      className="fixed inset-0 flex flex-col"
      style={{
        top: "var(--safe-area-top)",
        bottom: "var(--safe-area-bottom)",
        left: "var(--safe-area-left)",
        right: "var(--safe-area-right)",
      }}
    >
      <Header />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 pb-4 sm:px-6 lg:px-8">{children}</div>
      </main>
      <MobileBottomNav />
    </div>
  );
}
