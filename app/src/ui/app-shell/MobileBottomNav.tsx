import { Link, useRouterState } from "@tanstack/react-router";
import { BookHeart, CircleUserRound, Home } from "lucide-react";

const navItems = [
  { to: "/", label: "Home", icon: Home },
  { to: "/my-stories", label: "My Stories", icon: BookHeart },
  { to: "/profile", label: "Profile", icon: CircleUserRound },
] as const;

export function MobileBottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav className="border-t border-accent-soft  md:hidden">
      <div className="flex h-18 items-center justify-around py-2">
        {navItems.map(({ to, label, icon: Icon }) => {
          const isActive = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className="flex min-w-[44px] flex-1 flex-col items-center justify-center gap-1.5"
            >
              <Icon
                className={`h-7 w-7 transition-colors ${
                  isActive ? "text-gray-900 dark:text-gray-300" : "text-gray-500 dark:text-gray-400"
                }`}
                strokeWidth={isActive ? 1.5 : 1}
              />
              <span
                className={`text-xs transition-colors ${
                  isActive
                    ? "font-medium text-gray-900 dark:text-gray-300"
                    : "text-gray-500 dark:text-gray-400"
                }`}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
