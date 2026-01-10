import { Link, useRouterState } from "@tanstack/react-router";
import { SpellboundLogo } from "@/ui/icons/SpellboundLogo";

const navItems = [
  { to: "/", label: "Home" },
  { to: "/my-stories", label: "My Stories" },
  { to: "/profile", label: "Profile" },
] as const;

export function Header() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <header className="z-10 border-b border-gray-200 hidden sm:block">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 md:h-16 lg:px-8">
        {/* Logo - always visible */}
        <Link to="/" className="flex-shrink-0">
          <SpellboundLogo className="h-8 w-auto md:h-10" />
        </Link>

        {/* Desktop Navigation - hidden on mobile */}
        <nav className="hidden md:flex md:items-center md:gap-8 text-lg">
          {navItems.map(({ to, label }) => {
            const isActive = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`transition-opacity font-medium ${
                  isActive
                    ? "text-accent hover:text-accent-hover"
                    : "text-foreground hover:opacity-80"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
