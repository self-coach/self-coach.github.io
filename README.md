# Self Coach

A backend-less PWA of descriptor-driven training routines — coaching methodology encoded
as data (routine descriptors), rendered as a minimalist Apple-HIG-style app.

**Live:** https://beentheretwice.github.io/self-coach/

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

## Stack

SolidJS 2.0 · Vite · TypeScript · zero runtime deps beyond solid-js · GitHub Pages.

## Develop

```sh
npm install
npm run dev
npm run build   # -> dist/
```

Deploys automatically to GitHub Pages on push to `main` (Actions).

## License

Apache-2.0 — see [LICENSE](LICENSE).
