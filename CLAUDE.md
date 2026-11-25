# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Purpose

Sandbox Next.js app ("TT DEMO") used to try out feature implementations. The home page (`src/app/page.tsx`) just renders the "TT DEMO" heading; new experiments are added as routes/components on top of it.

## Next.js version warning

@AGENTS.md

Next.js here is 16.x (React 19.3) and differs from older versions in training data. Before writing Next-specific code, check the bundled docs in `node_modules/next/dist/docs/` (`01-app/` covers the App Router). `AGENTS.md` is managed by `next dev` — don't delete its block.

## Commands

- `npm run dev` — dev server at http://localhost:3000
- `npm run build` — production build (also type-checks)
- `npm run start` — serve the production build
- `npm run lint` — ESLint (flat config: `eslint-config-next` core-web-vitals + typescript)

No test framework is configured yet.

## Architecture notes

- App Router only, sources under `src/app/`; import alias `@/*` → `src/*`.
- `next.config.ts` enables `cacheComponents` and `partialPrefetching` (affects data fetching/caching semantics — read the bundled docs before using `fetch`, dynamic APIs, or caching directives) and wires Tailwind through the `@tailwindcss/turbopack` CSS loader.
- Styling: Tailwind CSS v4, configured CSS-first in `src/app/globals.css` (`@import "tailwindcss"` + `@theme inline`); there is no `tailwind.config.*`. Light/dark colors come from CSS variables `--background`/`--foreground` toggled by `prefers-color-scheme`.
- Root layout (`src/app/layout.tsx`) loads Geist fonts via `next/font` and sets `lang="ca"`; typed with the global `LayoutProps<"/">` helper (generated route types).
