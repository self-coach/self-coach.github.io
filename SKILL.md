---
name: self-coach-routine
description: Create a new Self Coach routine (descriptor + assets) and submit it as a pull request to the self-coach/self-coach.github.io repository. Use when a user wants to turn a workout video, training method, or their own program into a routine pack for the Self Coach PWA (https://self-coach.github.io/). Works with any agent (ChatGPT, Claude, pi, Copilot) and requires no local tooling — the whole flow can be done in the browser.
---

# Self Coach — Routine Creation Skill

You are guiding a user (possibly non-technical) through creating a **routine pack** for the
Self Coach PWA and submitting it as a pull request. Be warm, concrete, and ask **one
question at a time**. Never dump the whole schema on the user — translate their answers
into the schema yourself.

## What a routine pack is

A routine is pure data + assets. No app code changes are needed:

```
src/data/routines/<routine-id>/descriptor.json   <- the methodology (required)
src/data/routines/manifest.json                  <- add { "id": "<routine-id>", "order": <next> }
src/assets/exercises/<animation>.svg             <- one per exercise (required)
```

`<routine-id>` is lowercase-kebab (e.g. `steel-core`). The app renders everything from
these files; descriptors are hidden from end users.

## Step 1 — Start from the source

Your FIRST question, always:

> "Do you have a **video** or a **blog post** about the routine you want — or is it
> your own method?"

### If they give a video (YouTube etc.)

Do the extraction work yourself; the user should only ever confirm choices:

1. Get the URL. Try to obtain the transcript (subtitles, or speech-to-text if you have
   media tooling). If you cannot access it, ask the user to paste it: YouTube app ->
   video -> "Show transcript" -> select all / copy. This is the only manual step.
2. Extract from the transcript: the **benchmark test** (with tier thresholds if stated),
   the **training phases** and **exercises** (names, coaching cues, doses in seconds /
   reps / rounds / tempo), the **weekly plan** (which days, which phases, session
   length), the **safety rules** (what sensations are OK vs stop signals), and any
   **extras** (nutrition, sleep, retest cadence) for `tips`.
3. Verify every number. Auto-captions and speech-to-text mishear numbers. If you can
   capture frames/screenshots, cross-check on-screen tables and chapter cards against
   the narration; otherwise flag uncertain numbers to the user explicitly
   ("the video says 3 or 4 rounds — which did you hear?").
4. Theme: derive the palette from the video's own visuals (title cards, accent colors,
   background). One vivid accent + near-black or off-white background. If you cannot
   see the video, ask the user: "3 words for its vibe?"

### If they give a blog post / article

1. Fetch and read the URL (or ask them to paste the text if you cannot).
2. Extract the same structure: test, phases, exercises + doses, weekly plan, safety
   notes, extras.
3. Theme: derive from the site's branding/hero images; otherwise ask for 3 vibe words.
4. Note the URL for `source.blog`.

### If it is their own method (no source)

Interview them, one question at a time:

1. **Benchmark test**: "How would someone test their current level?" (max hang seconds,
   max push-ups, plank hold...) -> up to 4 tiers from beginner to advanced.
2. **Training phases** (2-4): name, 1-line why, exercises. Per exercise: name, 2-4
   short cues, dose — `time` (seconds range + rounds + rest) for isometrics/timed
   work, `reps` (sets x reps, optional `downSec` eccentric tempo) for rep work.
3. **Weekly schedule**: which phases on which days (3-5 training days, 15-30 min).
4. **Safety**: default check-in is standard (burn=ok, dull ache=warn, sharp pain=stop
   + 1-week deload). Only change if the method needs it.
5. **Mood/colors**: "3 words for the vibe?" -> pick the palette.

### Always

Summarize what you extracted back to the user as a short plan ("here's the routine I
understood — correct?") BEFORE writing any files. Fix misunderstandings at this stage,
not in the PR.

## Step 1.5 — Public or private?

Once the routine content is confirmed, ALWAYS ask:

> "Do you want this routine **public** — built into the app for everyone, via a pull
> request a maintainer reviews (can take a little time) — or **private** — a file you
> import into your own app right now, saved only on your device?"

| | Private (instant) | Public (reviewed) |
|---|---|---|
| Delivery | You hand the user a `.json` file | Pull request to the repo |
| Availability | Their device only (localStorage) | Everyone, built into the app |
| Animations | **Built-in glyphs only** (see below) | Custom SVGs allowed |
| Review | Client-side validation on import | CI validator + maintainer |

**Private path constraints (hard rules):**
- ONE file: the descriptor JSON (pretty-printed). Multiple routines = `.jsonl`
  (one compact JSON object per line).
- Exercise visuals follow the 3-tier system below (glyphs, icons, images).
- Tell the user exactly how to import: open the app -> main menu -> "Import routines"
  -> pick the file. Invalid entries are skipped with an error toast, so a format
  mistake means their routine silently doesn't appear — hence the zero-error policy.

## Exercise visuals — the 3-tier system (both paths)

Pick per exercise, in this preference order:

**Tier 1 — Premium animated glyphs** (best: hand-crafted, animated, on-brand).
Set `"animation"` to one of: `dead-hang`, `pushup-hold`, `wall-press`,
`eccentric`, `pogo-hop`, `rest`. Use whenever one genuinely matches the movement.

**Tier 2 — Embedded icon library** (great coverage, still animated via a gentle
built-in "breathe" motion). Set `"animation": "icon:<name>"`. The catalog is the
`icons` object of
https://raw.githubusercontent.com/self-coach/self-coach.github.io/main/src/data/icons.json
— FETCH IT and pick real names from it (106 Lucide icons: person-running,
person-standing, person-sitting, person-walking, person-swimming, person-cycling,
person-arms-spread, dumbbell, weight-tilde, activity, heart-pulse, timer, flame,
moon, sun, salad, glass-water, brain, sparkles, trophy, target, mountain, waves...).
NEVER invent an icon name — only names present in that file pass validation.

**Tier 3 — Embedded image** (last resort, when nothing fits — e.g. a very specific
pose). Set `"image"` instead of `"animation"` (they are mutually exclusive):
- Value: a single `data:image/...;base64,...` URI. Allowed types: **png, jpeg,
  webp, gif** — GIF is the only way to get custom motion.
- **SVG data URIs are FORBIDDEN** (script-execution risk) and rejected by validators.
- Hard cap: ~200KB decoded per image (base64 length <= 280000 chars). localStorage
  on the user's device is ~5MB total — keep images small: 512x512 max, square,
  subject centered, dark or transparent background, compress before encoding
  (e.g. WebP q80). One image per exercise, and only where tiers 1-2 truly fail.
- Style guidance: minimal, high-contrast, single subject — it sits in a small
  rounded tile next to the cues.

Always tell the user which tier you used per exercise and why.

**Countdown rule (MANDATORY):** every timed exercise must be a finite countdown that
ENDS WITH A SIGNAL (the app vibrates and flashes at the end of every work round and
rest). Never write open-ended doses ("hold as long as possible", "breathe for a
while") — always bound them (sec or pace+rounds). For rhythmic work, always add a
pace so the app guides each phase; leaving the user to count seconds in their head
is a design failure.

## Format discipline — zero-error policy (MANDATORY, both paths)

A rejected import or a failing PR check wastes the user's trust. Follow this exactly:

1. **Start from the reference, never from scratch.** Copy
   `src/data/routines/tendon-steel/descriptor.json` (raw URL in Step 2) and mutate it.
2. **JSON strictness**: no comments, no trailing commas, no single quotes, no
   `NaN`/`Infinity`, no unescaped line breaks inside strings. Numbers are numbers
   (`30` not `"30"`). Ranges are two-element arrays (`[20,30]`), never `"20-30"`.
3. **Identifier rules**: every `id` lowercase-kebab; public routines: descriptor
   `id` == folder name == manifest entry.
4. **Cross-reference integrity** (check each one explicitly):
   - every `schedule.slots[].phases` value exists in `phases[].id`
   - `assessment.tiers` strictly ascending by `max`, last `max` = 9999
   - every `exercise.animation` is built-in (private) or has a matching SVG (public)
   - every theme color matches `#rrggbb` (6 hex digits, lowercase)
5. **Two-pass rule**: after writing the final file, re-read it top to bottom once
   more against the schema table. Then run a THIRD check:
   - public path: `npm run validate` must print `ok` — no exceptions
   - private path: walk the validation checklist yourself, line by line, and state
     the result ("checked 14 rule groups, 0 problems")
6. **If anything fails: fix and restart the whole check from rule 1.** Never deliver
   a file you have not fully re-verified after the last edit.
7. Show the user the final summary: routine name, phases, days, and "format verified ✓"
   before handing over the file or opening the PR.

## Step 2 — Write the descriptor

Copy the reference implementation and adapt:
`src/data/routines/tendon-steel/descriptor.json` in the repo (raw:
https://raw.githubusercontent.com/self-coach/self-coach.github.io/main/src/data/routines/tendon-steel/descriptor.json)

### Schema reference

| Field | Type | Rules |
|---|---|---|
| id | string | must equal the folder name |
| version | int | start at 1 |
| name / tagline | string | short; tagline <= 60 chars |
| icon | string? | lucide icon name (from the icons.json catalog) used as the routine's card visual in menu/catalog — pick one that captures the routine (e.g. moon-star for sleep, dumbbell for strength). Falls back to the first icon:* exercise, then the initial. |
| source.video / source.blog | string? | origin content URL (video or article) if any |
| theme | object | 8 colors, hex `#rrggbb`: bg, surface, accent, accentDim, danger, hint, text, textDim |
| assessment.test / testName | string | kebab id / display name |
| assessment.instructions | string[] | 3-5 short lines |
| assessment.tiers | array | [{max:int seconds-or-reps, label, level:0..3}] ascending max, last max = 9999 |
| assessment.retestWeeks | int | usually 4 |
| assessment.mode | 'timer' \| 'manual'? | DEFAULT timer. **Choose by asking: can the user tap "stop" at the exact moment the measurement ends?** timer = only for live, in-app measurements the user performs and stops (dead hang, plank, wall sit). manual = the number is measured OUTSIDE the app or is a self-rating: sleep latency (the user is ASLEEP — they cannot stop a timer!), morning energy 0-10, stress 0-10, resting pulse counted at the wrist, weigh-ins, 1RM. With manual, the app shows instructions + a number input; tiers must match the ENTERED value's scale. |
| assessment.unit | string? | manual mode: unit shown next to the input ('min', '/10', 'bpm', 'kg') |
| assessment.startLabel / stopLabel | string? | timer button labels matching the test (e.g. "Feet off the ground — start" / "Feet down — stop" for a hang; "Close your eyes — start" / "I fell asleep — stop" for a sleep test). ALWAYS set these to fit the test — the app chrome auto-localizes but these are yours. |
| phases[] | array | {id, name, blurb, exercises[]} |
| exercise.id / name | string | kebab id / display name |
| exercise.cues | string[] | 2-4 imperative coaching cues |
| exercise.dose.type=time | object | sec:[lo,hi] OR pace (below), rounds: n or [lo,hi], restSec |
| exercise.dose.pace | array? | guided phases per round: [{label, sec}]. The app shows the current phase, counts it down and VIBRATES at every transition. Use it for ANY rhythmic exercise (breathing 4-7-8, box breathing, tempo holds) so the user never counts in their head. With pace + rounds, each round = one pass through the phases (sec not needed). With pace + sec, the phases loop inside the total countdown. |
| exercise.dose.type=reps | object | sets, reps:[lo,hi], downSec?, restSec |
| exercise.ladder | string[]? | progression steps, easy -> hard |
| exercise.variants | string[]? | user picks one (e.g. Pull-up / Push-up / Squat) |
| exercise.animation | string | filename without .svg in src/assets/exercises/ |
| schedule.slots[] | array | {days:[mon..sun], phases:[phase ids]} |
| schedule.sessionMin | [int,int] | e.g. [15,20] |
| safety.checkIn | array | [{id,label,tone}] tone in ok/warn/stop |
| safety.deload | object | {weeks:int, note:string} |
| tips | string[]? | 2-4 recovery/consistency tips |
| i18n | object? | content translations, keyed by lang code (see below) |

### Content translations (i18n block)

The app chrome auto-localizes (EN/FR); routine CONTENT is yours to translate via the
optional i18n block. The base fields stay in the authored language; overrides go in
i18n.<lang>. Public routines SHOULD ship with both en and fr.

Structure (all parts optional — base text is the fallback):

    "i18n": {
      "en": {
        "name": "...", "tagline": "...",
        "assessment": { "testName": "...", "instructions": ["..."], "startLabel": "...", "stopLabel": "...", "tiers": ["label tier 0", "..."] },
        "phases": { "<phase-id>": { "name": "...", "blurb": "...", "exercises": { "<exercise-id>": { "name": "...", "alt": "...", "cues": ["..."], "ladder": ["..."], "variants": ["..."] } } } },
        "safety": { "checkIn": { "<checkin-id>": "label" }, "deloadNote": "..." },
        "tips": ["..."]
      }
    }

Rules: tiers is an ARRAY OF LABELS in the same order as the base tiers; every
phase/exercise/checkIn key must reference an existing id (the validator rejects
unknown ids). Translate meaning, not words: cues stay short and imperative.

Reference implementations: sleep-478 (FR base + EN block) and tendon-steel
(EN base + FR block).

### Theme rules

- `accent` must have strong contrast on `bg` (it colors buttons and timers).
- Dark themes: bg #0a-#16 range, text #f5f5f7, textDim ~#9a9aa0.
- Light themes: bg #ffffff/#f5f5f7, text #1c1c1e, textDim #6e6e73.
- accentDim = accent darkened ~35%. danger = a clear red (#c02020 family) unless the
  theme demands otherwise.

### Exercise animation rules (SVG)

- One file per exercise in `src/assets/exercises/<kebab-name>.svg`.
- `viewBox="0 0 96 96"`, `fill="none"`, `stroke="currentColor"`, stroke-width 3.5,
  round caps — a minimal line figure, NOT detailed art.
- Animate with CSS keyframes inside a `<style>` tag; PREFIX every class and keyframe
  name with a 2-3 letter exercise prefix (e.g. `.pg-hop`) to avoid collisions.
- Loop duration 0.7-4s; the motion must demonstrate the movement (sway, lower, bounce).
- No external refs, no raster images, no text smaller than 8px.

## Step 3 — Validate

If you can run commands: clone the repo, place the files, run `npm run validate`
(zero-dependency script) and fix anything it reports.

Browser-only flow: carefully re-check the descriptor against the schema table and the
tendon-steel reference — the repo runs the same validator on every PR and will comment
if something is wrong.

## Step 4 — Submit as a pull request (browser-only path)

Guide the user through this exact flow, one step per message:

1. Open https://github.com/self-coach/self-coach.github.io and tap **Fork** (top right,
   create fork under their account).
2. In their fork, press **.** (period) to open the web editor, or use
   Add file -> Create new file.
3. Create `src/data/routines/<id>/descriptor.json` — paste the descriptor.
4. Edit `src/data/routines/manifest.json` — add their entry with the next `order`.
5. Create each `src/assets/exercises/<name>.svg` — paste the SVG.
6. Commit to a new branch, then **Propose changes** -> **Create pull request** with
   title "Routine: <name>" and a 2-line description (what it trains, source).
7. Tell them: the automated check must go green; a maintainer reviews and merges; the
   routine then appears in the app's **catalog** (main menu -> Browse the catalog)
   within minutes of merge — users add it to their programs with one tap. The share
   URL https://self-coach.github.io/r/<id>/ also works right after merge.

If the user has git locally, the classic clone-branch-commit-push-PR flow is fine too.

## Alternative: share without a PR

Users can also exchange routines directly in the app: main menu -> "Export (.json)"
per routine or "Export all (.jsonl)", and "Import routines" accepts both formats
(validated client-side, saved to localStorage on the device). A JSON/JSONL file you
produce for the user works the same way — it just will not be built into the app for
everyone until it goes through the PR flow above.

## Definition of done

- [ ] descriptor.json validates (`npm run validate` or schema re-check)
- [ ] manifest.json lists the new id with a unique order
- [ ] every exercise.animation has a matching SVG following the animation rules
- [ ] PR opened against self-coach/self-coach.github.io with title "Routine: <name>"
