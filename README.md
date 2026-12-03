# Self Coach

A backend-less PWA of descriptor-driven training routines — coaching methodology encoded
as data (routine descriptors), rendered as a minimalist Apple-HIG-style app.

**Live:** https://self-coach.github.io/

## Concept

- Each routine is a **content pack**: `src/data/routines/<id>/descriptor.json` + themed
  assets (colour theme extracted from the source material, animated SVG exercise glyphs).
- Descriptors encode the full coaching methodology — assessment test & tiers, training
  phases, doses, progression ladders, weekly schedule template, safety check-ins and
  deload rules — and are **hidden from end users** behind a clean UI.
- New routines are added by dropping in a new pack; the app picks it up from
  `src/data/routines/manifest.json`. No code changes needed.

## Features

- **Assessment onboarding** — timed benchmark test places you in a level; sessions adapt.
- **Session player** — countdown timers for isometric holds, tempo guidance for eccentrics,
  rep counters, rest timers, animated movement guides.
- **Safety engine** — post-session body check-in; sharp joint pain triggers an automatic
  deload week (shorter holds, fewer rounds).
- **Adjustable calendar** — pick days/times per training slot, export an .ics with
  recurring events; each event deep-links back into the app (hash-routed, static-host safe)
  and includes a retest reminder.
- **PWA** — installable, offline-capable via service worker, localStorage persistence.
  No account, no backend, no tracking.

## Create a routine with AI

The app has a **"Create your own routine"** entry that hands your AI assistant
(ChatGPT, Claude, or any agent) a ready-made prompt pointing at [`SKILL.md`](SKILL.md) —
an agent skill that interviews the user (video link, blog post, or own method),
extracts the protocol and theme, writes the descriptor + animated SVG exercises,
validates them (`npm run validate`), and walks the user through a browser-only
pull request. Every routine PR is checked by the `validate-routines` workflow.

## Repository & hosting

- **Org:** [`self-coach`](https://github.com/self-coach) — dedicated GitHub organization
- **Repo:** [`self-coach/self-coach.github.io`](https://github.com/self-coach/self-coach.github.io) — organization site repository
- **URL:** https://self-coach.github.io/ — served from the root (no path prefix)
- **Deploy:** GitHub Actions on push to `main` — `npm ci` → `vite build` →
  `upload-pages-artifact` → `deploy-pages` (OIDC, no stored secrets);
  Pages source is "GitHub Actions" (`build_type=workflow`)

## Stack

SolidJS 2.0 (`solid-js` + `@solidjs/web`) · [`@ui-sdk/solid`](https://ui-sdk.dev)
headless interaction behaviors (pinned) · Vite · TypeScript · hand-rolled
Apple-HIG design tokens (no CSS framework) · GitHub Pages.

## Develop

```sh
npm install
npm run dev
npm run build   # -> dist/
```

Deploys automatically to GitHub Pages on push to `main` (Actions).

## Exercise visuals

Three tiers, picked per exercise: premium animated SVG glyphs · an embedded catalog
of 106 [Lucide](https://lucide.dev) icons (`icon:<name>`, ISC licensed, see
`src/data/icons.json`) with a built-in motion · or a small embedded data-URI image
(png/jpeg/webp/gif, SVG forbidden, ~200KB cap). All validated in CI and at import.

## License

Apache-2.0 — see [LICENSE](LICENSE). Icons: Lucide (ISC, © Lucide Contributors).
