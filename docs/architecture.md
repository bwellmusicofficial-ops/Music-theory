# Music Theory Now: architecture record

Status: accepted for Phase 0 (P0-01). Changes to this file and to the contract
files it names go through the orchestrator.

## Decisions

| Decision | Choice | Reason |
| --- | --- | --- |
| App shape | One Next.js app (App Router), not a monorepo | One deployable, no workspace tooling; the engine stays separable by rule (below) rather than by package |
| Language | TypeScript, `strict` on | Contracts are the coordination mechanism between tasks |
| Styling | Tailwind CSS, colours only through CSS variables in `src/styles/tokens.css` | Theming and strand colours change in one place |
| Tests | Vitest; React Testing Library for components; Playwright from Phase 1 | Fast unit tests for the engine, which carries the correctness risk |
| Validation | Zod | One source for types and runtime checks of lesson files |
| Notation | VexFlow, wrapped by `src/components/stave` | Nothing outside that folder imports VexFlow |
| Audio | Tone.js, wrapped by `src/audio` | Nothing outside that folder imports Tone |
| Theory logic | In-house `src/engine`, no third-party theory library | Small, fully testable, and spelling rules must be exactly ours |
| Lesson content | JSON files under `content/`, validated in CI | Authors need no code; a CMS can replace files later |
| Progress storage | `ProgressSink` interface; localStorage in Phase 0, Supabase in Phase 1 | The lesson player never changes when storage does |
| Terminology | UK ids are canonical; display names come from the engine by setting | One switch, no duplicated content |

## Layout and ownership

Every task owns the folders listed for it and edits nothing else. Shared files
are edited only by the orchestrator between waves.

```
content/
  lessons/<grade>/<unit>/<slug>.json     lesson files            (P0-14, later content tasks)
  glossary/<grade>.json                  glossary entries
docs/
  architecture.md                        this file               (orchestrator)
  stave-interaction.md                   stave input design      (P0-07)
  lesson-authoring-guide.md              how to write a lesson   (P0-14)
src/
  app/                                   routes                  (orchestrator wires; pages by task)
  styles/tokens.css                      design tokens           (P0-03)
  components/ui/                         buttons, cards, etc.    (P0-03)
  components/stave/                      interactive stave       (P0-08)
  components/keyboard/                   piano keyboard          (P0-09)
  components/rhythm-pad/                 rhythm pad              (P0-10)
  engine/types.ts, engine/api.ts         CONTRACT                (orchestrator)
  engine/rng.ts, engine/pitch/           pitch engine            (P0-04)
  engine/rhythm/                         rhythm engine           (P0-05)
  audio/                                 audio engine            (P0-06)
  lesson/schema.ts, lesson/contracts.ts  CONTRACT                (orchestrator)
  lesson/player/                         six-step player         (P0-11)
  lesson/progress/                       ProgressSink (local)    (P0-11)
  lesson/questions/<type>/               one folder per type     (P0-12, P0-13)
  lesson/questions/index.ts              registry                (orchestrator)
  lesson/generators/                     question generators     (P1-04; two seeded in P0-12)
  games/<game>/                          one folder per game     (P0-15)
```

Shared files (orchestrator only): `package.json`, lockfile, `tsconfig.json`,
`tailwind.config.*`, `next.config.*`, `.github/`, `src/app/layout.tsx`, `src/app/(site)/layout.tsx` (the site header; lessons sit outside it),
registries, and the four contract files.

If a task needs a new dependency or a contract change, it says so in its report
instead of making the change.

## Expression

Dynamics, articulation, slurs, hairpins, tempo marks and changes, the pause and
repeat signs are optional fields on passages, designed in `docs/expression.md`.

## Dependency rules

```
engine      imports nothing from the app
audio       may import engine
components  may import engine, audio, components/ui
lesson      may import engine, audio, components
games       may import engine, audio, components, lesson/contracts
app         may import anything
```

`src/engine` must run in Node with no DOM, so it can later mark answers on the
server and be reused by a mobile app.

## Conventions

- Named exports only. One component per file. Files in kebab-case.
- Tests sit beside the code as `*.test.ts(x)`.
- Components take data through props; no component reads storage or the URL.
- Every interactive element works by touch, mouse and keyboard, and has an
  accessible name.
- Colour is never the only signal of right and wrong.
- Animation respects `LearnerSettings.reducedMotion`.
- No text in components that a lesson author would want to change; that text
  belongs in lesson files.
- Pitches in JSON and props use the engine's `Pitch` objects; ASCII strings
  ("F#4") appear only in lesson-file shorthand fields that say so.

## Audio contract (P0-06 implements in `src/audio/index.ts`)

```ts
export interface AudioEngine {
  /** Must be called from a user gesture before anything sounds (mobile browsers). */
  unlock(): Promise<void>;
  isUnlocked(): boolean;
  /** Loads piano samples; resolves when playable. Safe to call repeatedly. */
  load(): Promise<void>;
  /** Immediate note, for keyboard and stave taps. */
  noteOn(pitch: Pitch, velocity?: number): void;
  noteOff(pitch: Pitch): void;
  /** Plays a passage; resolves when it ends or is stopped. `onEvent` drives a cursor. */
  playPassage(
    passage: Passage,
    options: { bpm: number; countInBeats?: number; onEvent?: (bar: number, event: number) => void },
  ): { stop(): void; done: Promise<void> };
  /**
   * Metronome click on felt beats, with an accented first beat. `startTime` is
   * the audio-clock time (see `now()`) of the first click, so callers can line
   * beats and expected taps up with what the learner hears.
   */
  startMetronome(
    time: TimeSignature,
    bpm: number,
    onBeat?: (beat: number) => void,
  ): { stop(): void; startTime: number };
  /** Short interface sounds; silent when muted. */
  playUi(sound: 'correct' | 'wrong' | 'tap' | 'complete'): void;
  setMuted(muted: boolean): void;
  /** Seconds on the audio clock, for timing taps against scheduled beats. */
  now(): number;
}
export function getAudioEngine(): AudioEngine;
```

## Stave component contract (P0-07 refines, P0-08 implements)

Superseded: the accepted `StaveProps` is the revised interface in section 13 of
`docs/stave-interaction.md`. The original is kept below for history. Token names
in that document map to the real tokens as: `--text-primary` -> `--text`;
`--strand-current` is set by the parent and falls back to `--accent`.
The proposed engine functions `accidentalSigns` and `spokenPitch` stay local to
the stave folder until Phase 1.

```ts
export interface StaveProps {
  passage: Passage;
  /** 'read' shows notation only; 'edit' accepts input as designed in docs/stave-interaction.md. */
  mode: 'read' | 'edit';
  /** Called with the complete new passage after every edit. The parent owns state. */
  onChange?: (next: Passage) => void;
  /** What an edit may place. Omitted fields are not editable. */
  palette?: { durations?: Duration[]; accidentals?: boolean; rests?: boolean };
  /** Per-event visual state, keyed "bar:event". */
  marks?: Record<string, 'correct' | 'wrong' | 'highlight'>;
  /** Tapping a note in read mode, for "tap the mistake" and playback. */
  onEventTap?: (bar: number, event: number) => void;
  /** Playback cursor position, or null. */
  cursor?: { bar: number; event: number } | null;
  ariaLabel: string;
}
```

## Keyboard component contract (P0-09)

```ts
export interface KeyboardProps {
  low: Pitch;
  high: Pitch;
  showLabels?: boolean;
  highlight?: { pitch: Pitch; state: 'target' | 'correct' | 'wrong' }[];
  /** Reports the sounding key. Black keys are reported as sharps; callers respell if needed. */
  onNote?: (pitch: Pitch) => void;
  /** When false the component makes no sound itself. Default true. */
  sound?: boolean;
  disabled?: boolean;
}
```

## Rhythm pad contract (P0-10)

```ts
export interface RhythmPadProps {
  bars: Bar[];
  time: TimeSignature;
  bpm: number;
  countInBars?: number;
  /** Called when the performance ends. */
  onComplete: (result: TapResult) => void;
  /** 'perform' (default) is scored; 'free' is an unscored play-along. */
  mode?: 'perform' | 'free';
  latencyOffsetMs?: number;          // subtracted from tap times before matching
  metronome?: boolean;               // click continues after the count-in (default true)
  onTap?: (count: number) => void;   // free mode: running tap count
  /** Perform mode thresholds: 'perfect' within perfectMs (60), 'close' within toleranceMs (180). */
  perfectMs?: number;
  toleranceMs?: number;
  /** How far from an onset a tap is matched to it. Default toleranceMs. */
  matchWindowMs?: number;
  showRetry?: boolean;
  reducedMotion?: boolean;           // no pulsing or flashing; colour and icons still change
  // Live events (perform mode unless noted). The final TapResult is read from the
  // same incremental matcher, so these verdicts always equal it.
  /** Once per expected onset, as soon as it is decided: a tap is matched at once to the nearest
   *  unjudged onset within matchWindowMs, or the window passes with no tap (miss, errorMs null).
   *  A tap matched beyond toleranceMs is 'miss' with its signed errorMs ("Early" / "Late"). */
  onOnsetJudged?: (e: { index: number; verdict: 'perfect' | 'close' | 'miss'; errorMs: number | null }) => void;
  onExtraTap?: () => void;           // a tap that matched no onset
  onOnsetDue?: (index: number) => void; // an onset's time has arrived (drives a "now" marker)
  /** Each felt beat as it clicks; barIndex is negative in the count-in (-1 = last count-in bar); free mode wraps. */
  onBeat?: (beatIndex: number, barIndex: number) => void;
  onPhase?: (phase: 'idle' | 'count-in' | 'playing' | 'done') => void;
}
export interface TapResult {
  /** One entry per expected onset: signed error in ms, or null if missed. */
  errorsMs: (number | null)[];
  extraTaps: number;
  /** 0..1 */
  accuracy: number;
}
```

Latency calibration stores a single offset in ms as
`LearnerSettings.latencyOffsetMs` (default 0) and it is applied before scoring.
Sign: positive means taps arrive late (the device registers a tap after the
learner made it), so the pad subtracts the offset from every tap time. The
lesson player provides the settings to question components through a React
context (`useLearnerSettings()` in `src/lesson/player`); `tap-rhythm` passes
`latencyOffsetMs` to the pad. Tap matching uses a wider window than the
marking tolerance (`matchWindowMs`: 2.5 times the payload `toleranceMs`, at most
450 ms) so that `mark` can report "early" and "late" rather than "missed"; the
pad's `toleranceMs` is the payload tolerance, so live colours (green perfect,
amber close, red cross for a miss or a tap beyond tolerance), the results row
and `mark` agree. The count-in is shown counting up through the felt beats of one
bar (1 2 3 4, then "Tap!"). The helper `useTapAlong` turns the live events into
stave `marks` and `cursor` (see docs/stave-interaction.md section 5.4).

## Performance budget (P1-17)

`npm run check:budget` (`scripts/check-bundle-budget.mjs`) runs after `npm run build`, and in the CI `check` job right
after the build. It reads `.next/diagnostics/route-bundle-stats.json` and fails if:

- a route's first-load JavaScript, gzipped, is over its line in `ROUTE_BUDGET_KB` (set about 8 percent above the
  numbers measured on 25 Nov 2026: `/privacy` 157 KB, `/learn` 169, `/` 227, a lesson 284, a mock test 304; the lesson
  and mock lines were lowered to 250 on 15 Dec 2026, see below);
- VexFlow or Tone is in any route's first-load list (both must load on demand with `import()`);
- a learner page downloads zod up front (about 30 KB gzipped); only the account pages, which check their forms with
  zod and exist only in builds with accounts on, and the dev routes may;
- the on-demand VexFlow chunk grows past 410 KB gzipped (now 381) or the Tone chunk past 90 KB (now 79).

**Dev routes.** The test harness pages under `/dev/` exist only in builds made with `NEXT_PUBLIC_ENABLE_DEV_ROUTES=1`
(the end-to-end tests). Learners never download them and the production build CI checks does not contain them, but
a local `check:budget` after an end-to-end build does see them. They load every generator and question type at once
on purpose, so they have their own explicit line, `DEV_ROUTE_BUDGET_KB` (400 KB, about 320 measured), rather than the
learner budgets or the 250 KB default; the zod rule does not apply to them, the VexFlow and Tone rules do.

**On-demand generators and question types (15 Dec 2026).** By 10 Dec the Grade 2 and 3 work had pushed a lesson to
318 KB, a mock test to 339 and Tap It to 260, because the lesson and mock pages imported the full registries
(`generators/index.ts`, every generator and its zod params schema; `questions/index.ts`, every question type with its
component and zod payload schema), and `generators/shared/bars.ts` built a zod schema at module level, which brought
zod into Tap It. Now:

- `src/lesson/generators/load.ts` and `src/lesson/questions/load.ts` load generators and question types by id with
  `import()`. The lesson page (`src/lesson/player/load-modules.ts`) loads the ones its lesson names before the player
  starts; the mock page (`src/mock/modules.ts`) loads the config's generators while the intro shows, and on Start
  builds the paper, loading any question type the build asked for and did not have, then builds again. The loaded
  registries hold the same objects as the full ones, so resolution and papers are identical: `load-modules.test.ts`
  and `src/mock/modules.test.ts` compare every lesson and mock config against the full registries, and
  `resolve.equivalence.test.ts` is unchanged. **A new generator or question type is added to both the `index.ts`
  registry and its `load.ts`**; `load.test.ts` fails if they differ.
- The notation renderer slots that `src/lesson/setup.tsx` fills live in each type's `notation-slot.ts`, so filling
  them does not download the type.
- `gradeTimeSchema` lives in `generators/shared/bars-schema.ts`; mock question counts in `src/mock/count.ts`.

Rules that keep the numbers down: import `STRANDS`, `GRADES`, `STEP_ORDER` from `src/lesson/vocab.ts`, not from
`schema.ts`, in code that runs on a page; never import a question type's or generator's `index.ts` (or the full
registries) from page code, only through the `load.ts` files; prefer importing the file you need over a folder's
`index.ts` barrel (`@/lesson/player/context`, not `@/lesson/player`); do not build zod schemas at module level in files
that non-lesson code imports; do not import `zod` in anything the dashboard, course map or games load
(`src/mock/store.ts` validates by hand, with `attempt-schema.test.ts` keeping it in step with the zod schema); the
navigation bar's links do not prefetch. When a change makes a page heavier on purpose, raise its line in the script in
the same commit and say why. Sizes are for a production build with accounts off, as on Vercel.
