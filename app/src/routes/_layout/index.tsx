import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_layout/")({
  component: Home,
});

function Home() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <main className="flex w-full max-w-3xl flex-col items-center px-8 py-16">
        <div className="flex flex-wrap justify-center gap-4 text-base font-medium">
          <Link
            to="/login"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] md:w-[158px]"
          >
            Login
          </Link>
          <Link
            to="/health"
            className="flex h-12 w-full items-center justify-center rounded-full border border-solid border-black/[.08] px-5 transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a] md:w-[158px]"
          >
            Health
          </Link>
          <a
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] md:w-[158px]"
            href="https://tanstack.com/start/latest"
            target="_blank"
            rel="noopener noreferrer"
          >
            Get Started
          </a>
          <a
            className="flex h-12 w-full items-center justify-center rounded-full border border-solid border-black/[.08] px-5 transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a] md:w-[158px]"
            href="https://tanstack.com/router/latest/docs"
            target="_blank"
            rel="noopener noreferrer"
          >
            Documentation
          </a>
          <Link
            to={"/test-404" as "/" /** Satisfy typechecking for intentional 404 */}
            className="flex h-12 w-full items-center justify-center rounded-full border border-solid border-black/[.08] px-5 transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a] md:w-[158px]"
          >
            Not Found
          </Link>
          <Link
            to="/scenario-variants"
            className="flex h-12 w-full items-center justify-center rounded-full border border-solid bg-foreground text-background hover:bg-[#383838] dark:hover:bg-[#ccc] border-black/[.08] px-5 transition-colors dark:border-white/[.145] md:w-[180px]"
          >
            Scenario Variants
          </Link>
        </div>
      </main>
    </div>
  );
}
