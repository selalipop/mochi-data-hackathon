# Project Context: Spellbound Next

**Spellbound Next** is a modern web application built with **TanStack Start**, designed for interactive AI storytelling and roleplaying. It appears to be a successor or next-generation version of an existing "Spellbound" platform. The application features complex character interactions, scenario management, AI-generated narratives, and a virtual currency system ("Quills").

## Tech Stack

*   **Framework**: [TanStack Start](https://tanstack.com/start/latest) (Vite-based SSR/SPA framework).
*   **Routing**: [TanStack Router](https://tanstack.com/router/latest) (File-based routing in `src/routes`).
*   **API/RPC**: [oRPC](https://orpc.unnoq.com/) (End-to-end type-safe RPC).
*   **Database**: PostgreSQL with [Drizzle ORM](https://orm.drizzle.team/).
    *   Uses `pgvector` for embeddings (character/message search).
*   **Authentication**: Supabase (Auth & DB interactions).
*   **State Management**: TanStack Query (via `@orpc/tanstack-query`).
*   **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) and [HeroUI](https://www.heroui.com/).
*   **Validation**: Zod.
*   **Linting/Formatting**: Biome (primary) & ESLint.

## Architecture

### 1. Routing & Server-Side Rendering
The project uses **TanStack Start**, which leverages **TanStack Router** for both client-side and server-side routing.
*   **Routes**: Located in `src/routes`.
*   **File Structure**:
    *   `__root.tsx`: The root layout.
    *   `index.tsx`: The home page.
    *   `api/v1/rpc.$.ts`: The catch-all route that serves the oRPC API.

### 2. Client-Server Communication (oRPC)
Instead of traditional REST or GraphQL, the app uses **oRPC** for type-safe server functions.
*   **Definition**: Procedures are defined in `src/lib/orpc/router.ts`.
*   **Handler**: The API endpoint is mounted at `/api/v1/rpc` via `src/routes/api/v1/rpc.$.ts`.
*   **Middleware**:
    *   `unauthenticated`: Public access.
    *   `anonymous`: Allows authenticated users OR anonymous temporary sessions.
    *   `authenticated`: Strictly requires a logged-in user.
*   **Context**: Injects `cookieAdapter` and `user` (if auth) into procedures.

### 3. Database & Data Model
*   **Schema**: Defined in `src/lib/db/schema.ts`.
*   **Key Entities**:
    *   `users`: User accounts, tracking "Quills" (currency).
    *   `characters`: AI agents with `embedding` columns for vector search.
    *   `conversations` & `messages`: The core chat logs.
    *   `scenarios`: Story templates/settings.
    *   `story_notes`: A memory system for long-term narrative context.
*   **Vector Search**: Extensive use of `halfvec` and `vector` types for AI features.

## Key Directories

*   `src/routes`: File-system routing.
*   `src/lib/db`: Database configuration and Drizzle schema (`schema.ts`).
*   `src/lib/orpc`: API procedure definitions and router setup.
*   `src/lib/auth`: Supabase and auth helper utilities.
*   `src/lib/services`: Business logic layer (e.g., `authService.ts`).
*   `.output`: Build artifacts (TanStack Start output).

## Development Workflow

### Commands

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start the development server (Vite). |
| `pnpm build` | Build for production. |
| `pnpm start` | Start the production server (`node .output/server/index.mjs`). |
| `pnpm typecheck` | Run TypeScript validation. |
| `pnpm lint` | Run Biome and ESLint checks. |
| `pnpm fix` | Auto-fix linting issues. |

### Conventions

*   **Type Safety**: Strict TypeScript usage is enforced.
*   **RPC First**: Prefer creating oRPC procedures for server-side logic over creating manual API routes.
*   **Environment Variables**: Managed via standard `.env` files (referenced in `src/lib/env.ts` usually).
*   **Linting**: Run `pnpm lint` or `pnpm fix` before committing to ensure Biome compliance.
*   **Icons**: Using `file.svg`, `globe.svg`, etc., in `public` suggests standard asset management.

## Future Context
When adding features:
1.  **Database**: Check `schema.ts` first. If adding tables, follow Drizzle patterns.
2.  **API**: Add new procedures to `src/lib/orpc/router.ts` (or split into sub-routers if it grows).
3.  **UI**: Use HeroUI components and Tailwind v4 classes.
