# Mastery and retention (Phase 2 design)

Status: design for review, 7 December 2026. No product code has changed. Written for the owner (James) and
for the sessions that will build it. Section 12 holds the questions only the owner can answer, each with a
recommendation.

Phase 2's gate is that learners come back in a second and third week without being told to. This design gives
them a reason to: a short **Daily Mix** that brings back what they are about to forget, fixes what they got
wrong, and points to the next lesson. Progress they can see grows week by week. Nothing nags, nothing is lost
by taking a day off, and nobody is compared with anybody else.

## Contents

1. What exists today (the starting point, checked against the code)
2. The mastery model
3. Where review questions come from
4. The Daily Mix
5. The mistake bank
6. Motivation: XP, levels, streak, weekly goal, badges
7. Placement test
8. Data: device, account, migration 0007, caps
9. Phone UI outline
10. Build tasks
11. Test strategy
12. Questions for the owner

Appendix A: every number in one table. Appendix B: what the rough simulation showed.

---

## 1. What exists today

Every claim here was checked in the files named.

**What is recorded per answer.** `AttemptEvent` (`src/lesson/contracts.ts`) holds lesson id, step, question
id, skill, question type, correct, score 0..1, `msTaken`, an optional generator `seed` and the time `at`.
There is **no field for "a hint was used"**. It can be worked out, though: the player's rules
(`src/lesson/player/machine.ts`, header comment) are that in practice a first wrong answer shows the hint and
gives a second attempt, and "every answer given (including a first wrong practice answer) is one
AttemptEvent. Skipped and timed-out questions give no event". Both attempts at one practice question carry the
same lesson, step, question id and seed (`makeEvent` copies `item.seed`, and the item is resolved once per
question in `resolveAll`). So "wrong, then right" on the same question within a session is a hinted answer.
Challenge rounds show no hints (`challengeStepSchema` in `src/lesson/schema.ts`).

**Lesson steps.** The six steps are `hook, explore, name, practice, challenge, recap` (`STEP_ORDER` in
`src/lesson/vocab.ts`). Only practice and challenge produce answers. (The Phase 2 brief's "learn, practice,
challenge, review" maps onto these; there is no "review" step in a lesson, and this design does not add one.)

**Where answers are kept.**
- Device: `mtn:v1:attempts`, newest last, capped at `MAX_ATTEMPTS = 2000` (`src/lesson/progress/local.ts`).
- Account: table `attempts` (0001), append-only for the learner. Its dedupe key is
  `(user_id, lesson_id, step, question_id, occurred_at)`. A new device receives only the newest 1000
  (`LIMITS.snapshotAttempts` in `src/sync/wire.ts`; `.limit(LIMITS.snapshotAttempts)` in
  `src/accounts/progress/supabase.ts`).
- The sync route keeps only attempts whose lesson id is a real lesson (`onlyKnownAttempts` in
  `src/accounts/progress-handlers.ts`, using `knownLessonIds()` in `src/accounts/known-ids.server.ts`). **So
  review answers must carry the id of a real lesson**, not a made-up id such as `daily-mix`. This design
  records every review answer under the lesson its question came from.

**Consequence:** a model that re-reads raw answers every time would forget a skill practised more than about
1000 answers ago on a new device, and more than 2000 ago on the same device. Section 8 adds a small
per-skill summary that is saved, so nothing learned is lost when old answers drop off.

**Lesson states.** `LessonState` already has `'mastered'` (`src/lesson/contracts.ts`; 0001 enum
`lesson_state`), the course map already draws it as a star (`src/components/site/state-mark.tsx`), and the
database never lets a lesson go back from complete or mastered (`private.lesson_progress_monotonic` in 0001).
But **nothing ever sets `'mastered'`**: the player only carries it over from saved progress
(`createInitialState`, `lessonStateOf` in `machine.ts`). This design gives it a meaning (section 2.6).

**What the dashboard shows today** (`src/progress-view/`, used by `src/components/site/home/home-view.tsx`):
- `streak()` in `activity.ts`: consecutive local days with at least one answer, "no freezes, no grace beyond
  today is not over yet".
- `weekSummary()`: minutes, sessions and answers since Monday.
- `strandProgress()` in `progress.ts`: share of each strand's lessons complete.
- `weakestSkills()` in `activity.ts`: lowest accuracy over the last 200 answers (at least 5 answers, below
  90%), shown as "Worth another look".

**Skills.** 65 skill ids (`SKILLS` in `src/lesson/skills.ts`, generated from section 9 of
`docs/lesson-authoring-guide.md`). Each question gives evidence for exactly one skill (`questionBase.skill`
in `schema.ts`).

**Fresh questions.** Generators are pure given a seed (`QuestionGenerator.generate` in `contracts.ts`), and the
player derives the seed from lesson id, question id and a counter (`deriveSeed` in `machine.ts`), so a recorded
seed replays the same question. `GENERATOR_SKILLS` (`src/lesson/generators/coverage.ts`) lists which skills
generators serve. Section 1 of `docs/generators-grade-1.md` lists the skills left to authored questions:
`rhythm.grouping.bar-conventions`, the five `terms.*` skills and `score-reading.passage.find-features`. The
four terms lessons have challenge pools of 9 authored questions and no generated ones (checked in
`content/lessons/1/terms-1/*.json`).

**Games and mock tests.** Games record best scores only, not answers or skills (the runners in
`src/app/(site)/games/*/runner.tsx` call `syncGameBest`; nothing in `src/games` calls `recordAttempt`). Term Blitz has its own in-round spaced
repetition (`src/games/term-blitz/scheduler.ts`), which stays as it is. A mock attempt stores a correct/total
tally per skill (`skills` in `src/mock/attempt-schema.ts`); the account keeps a per-skill fraction
(`mock_results.breakdown`, `private.breakdown_ok` in 0001).

**Settings** live on the device only (`mtn:v1:settings`, `src/settings/storage.ts`). Nothing in `src/sync` or
`src/accounts` writes `profiles.settings` (checked by search), and `private.settings_ok` in 0001 refuses any
key it does not list.

**Limits from 0005** (`supabase/migrations/0005_security_hardening.sql`): attempts 240 a minute (0001), 5000
an hour, 30000 a day; lesson_progress 1000 rows and 1500 writes an hour; game_scores and mock_results their own
caps. The sync route allows 1800 requests an hour per learner (`SYNC_REQUESTS_PER_HOUR` in
`src/accounts/throttle.ts`) with up to 200 attempts each (`LIMITS.syncAttempts`).

---

## 2. The mastery model

### 2.1 The idea in one paragraph

Each skill has a **half-life**: how many days until the learner would have about a 50% chance of
remembering it. A new skill starts with a short half-life (2 days after a good lesson). Each time the
learner gets it right **after a gap**, the half-life doubles. Getting it wrong halves it. A skill is **due**
when half its half-life has passed (predicted recall about 71%), which is the moment a review does the most
good while still feeling achievable. Alongside the half-life the model keeps a running **accuracy** (how well
recent sessions went), so a skill just got wrong never shows as strong. **Strength** shown to the learner is
accuracy times predicted recall. A skill is **mastered** once its half-life reaches 16 days with good recent
accuracy, which takes a lesson plus about three spaced reviews over a week or so: exactly what week two and
three of using the site produce.

### 2.2 From answers to evidence

Three steps, each a pure function.

**Step 1: runs.** A *run* is one question asked: its first answer and, in practice or the Daily Mix, a second
answer after the hint. Group attempts with the same `lessonId`, `step`, `questionId` and `seed` that are less
than 10 minutes apart: the first is try 1, the next (if any) is try 2. Authored questions have no seed; their
lesson, step and question id still identify them.

**Step 2: run quality** (0 to 1):

| Run | Quality |
| --- | --- |
| Right first time | 1.0 |
| Right first time but slow, on a type where speed means something (below) | 0.85 |
| Wrong, then right after the hint | 0.4 |
| Wrong (and wrong again, or no second try) | 0 |

Speed means something only for quick recognition questions: `multiple-choice` (slow = over 8 s) and
`note-on-stave` (slow = over 10 s). For tapping, listening, keyboard and the build-it types the time mostly
reflects the music's length or the instrument, so it is ignored. If the learner has the **untimed** setting on
(`LearnerSettings.untimed`), speed is ignored everywhere. Slow is never wrong: 0.85 still counts as a success.
`score` (partial credit, e.g. tapping) is not used beyond `correct`; keeping one rule makes the model easier to
test and explain.

**Step 3: sessions.** All runs on one skill with gaps under 30 minutes form one *session* (the same gap
`sessionsOf` uses in `progress-view/activity.ts`). Session quality `q` is the mean of its run qualities. A
lesson's practice and challenge on the same skill are therefore one session, not ten separate pieces of
evidence: that is what stops one lesson counting as a week of revision.

A **mock test** gives one session per skill it tested, with `q = correct / total` (device) or the stored
fraction (account). Games give no evidence in Phase 2 (question 12.6).

### 2.3 The skill state

```ts
interface SkillState {
  skill: string;
  halfLifeDays: number;      // 0.5 .. 180
  accuracy: number;          // 0 .. 1, running average of session quality
  lastAt: number;            // epoch ms of the end of the last session
  sessions: number;
  lapses: number;
  masteredAt: number | null; // first time it reached mastered; never cleared
  source: 'practice' | 'placement';
}
```

### 2.4 Updating after a session

Classify the session: **success** if `q >= 0.8`, **shaky** if `0.5 <= q < 0.8`, **lapse** if `q < 0.5`.

First session on a skill:
- half-life 2 days after a success, 1 day if shaky, 0.5 days after a lapse;
- accuracy = `q`.

Every later session, with `gap` = days since `lastAt` and `spacing = min(1, gap / (halfLife / 2))` (0 when
reviewed straight away, 1 when reviewed at or after the due time):
- success: `halfLife = min(180, halfLife * (1 + spacing))` (doubles when on time; barely moves when crammed);
- shaky: half-life unchanged;
- lapse: `halfLife = max(0.5, halfLife / 2)`, `lapses + 1`;
- `accuracy = 0.5 * accuracy + 0.5 * q`;
- `lastAt` = session end, `sessions + 1`;
- `masteredAt` is set (once) when the new state meets the mastered rule (2.6).

### 2.5 Strength, due, and the words shown

- **Predicted recall** at time `t`: `2 ^ (-(t - lastAt) / halfLife)` (days).
- **Strength** at `t`: `accuracy * predicted recall`, 0 to 1. Used for meters and ordering, never shown as a
  bare percentage to the learner.
- **Due** when `t >= lastAt + halfLife / 2`.
- **Status words** (always shown as words, with an icon):

| Status | Rule |
| --- | --- |
| Not started | no state |
| Learning | half-life under 4 days, or accuracy under 0.6 |
| Getting there | half-life 4 to under 8 days |
| Strong | half-life 8 days or more, not yet mastered |
| Mastered | `masteredAt` set (stays, see 2.6) |

"Ready for review" is a separate flag shown next to any status when the skill is due. The words are kind on
purpose: a skill is "ready for review", never "fading" or "at risk".

With on-time reviews the gaps between reviews are about 1, 2, 4, 8, 16, 32, 64 and finally 90 days.

### 2.6 The mastered rule, and lessons

A skill becomes **mastered** when, after a session:
1. half-life is at least 16 days,
2. accuracy is at least 0.8, and
3. that session had **at least two runs and quality at least 0.9** (a confirming session: one lucky guess on
   a two-option question cannot master a skill; the Daily Mix asks two questions when a review could cross the
   line, section 4.3).

From a lesson that goes: lesson (half-life 2), review a day later (4), two days later (8), four days later
(16, mastered). About a week, three short reviews.

**Mastered stays mastered.** `masteredAt` is never cleared. If a mastered skill later becomes due, it shows
"Mastered" with "ready for review", and the Daily Mix brings it back. This avoids taking away something earned
(loss aversion), and matches the database, which never lets a lesson leave `mastered`.

**Lessons.**
- *Complete* keeps its current meaning: the challenge was passed (unchanged).
- *Mastered* (new meaning for the existing state): complete, and every skill in the lesson's `skills` list has
  `masteredAt`. The app upgrades the saved `LessonProgress` to `'mastered'` when this first becomes true.
  Through the existing sync this reaches `lesson_progress` with no schema change.
- A lesson's answers are just evidence. Passing the challenge is not extra evidence beyond its answers.
- A complete lesson whose skills are now due is not "un-completed"; its skills show "ready for review".

### 2.7 Why these numbers (children and adults)

- **Start at 2 days, due after 1.** New material is forgotten fastest in the first day or two; the classic
  forgetting-curve findings and common spaced-repetition defaults agree on a first review about a day later.
- **Double, not multiply by 2.5.** Many flashcard tools grow intervals by about 2.5. Our learners are as young
  as 11, reviews mix several question types, and a rough simulation (appendix B) mastered fewer skills with
  2.5 than with 2. Doubling also keeps the rule explainable: "each good review doubles how long it lasts".
- **Due at about 71% predicted recall.** Reviewing when recall is around 70 to 80% keeps most review answers
  right (motivating, especially for children) while still being spaced enough to strengthen memory. Waiting
  until 50% would mean failing about half of all reviews.
- **Halve on a lapse, never reset to zero.** Something once known is relearned faster than something new;
  halving brings it back quickly without wiping the learner's history.
- **One parameter set for everyone.** The model does not use age. Adults lose very little (a few more
  reviews than they strictly need), and not using age keeps to data minimisation: the age band is never
  read by the learning code.
- **Cap at 180 days** (review at least every 90 days): mastered skills still come round a few times a year,
  which suits exam preparation.

These are starting values, not research results for this site. They sit in one file (`params.ts`) so they can
be tuned. Section 11 describes the simulated learners that test them, and question 12.9 asks about checking
them against real learners later.

### 2.8 Module and API

New folder **`src/mastery/`**: pure TypeScript, no React, no storage, no network, no clock (every function takes
`now`), no randomness except through an injected `Rng` from `src/engine/rng`. It may import types from
`src/lesson/contracts.ts`, `src/lesson/schema.ts` and `src/lesson/vocab.ts`, and nothing from components,
sync, accounts or progress-view. Add this rule to "Dependency rules" in `docs/architecture.md`.

```ts
// src/mastery/params.ts       every number in appendix A, exported as constants
// src/mastery/types.ts        SkillState, Evidence, Checkpoint, Totals, LearnerModel, MixPlan, ...

// src/mastery/model.ts
export interface ModelOptions { untimed: boolean }
export interface DayClock {          // local days; injected so tests use UTC and the app uses the device zone
  dayIndex(ms: number): number;      // whole local days since an epoch
  weekIndex(ms: number): number;     // Monday-start local weeks (same rule as startOfWeek in activity.ts)
}
export interface Run { lessonId: string; step: StepId; questionId: string; skill: string; type: QuestionTypeId;
  seed?: number; at: number; first: AttemptEvent; second?: AttemptEvent }
export interface Evidence { skill: string; at: number; quality: number; runs: number }

export function runsOf(attempts: readonly AttemptEvent[]): Run[];
export function runQuality(run: Run, opts: ModelOptions): number;
export function sessionsOf(runs: readonly Run[], opts: ModelOptions): Evidence[];
export function mockEvidence(mock: { at: number; skills: readonly { skill: string; correct: number; total: number }[] }): Evidence[];
export function applyEvidence(state: SkillState | undefined, ev: Evidence): SkillState;
export function recallAt(s: SkillState, now: number): number;
export function strengthAt(s: SkillState, now: number): number;
export function dueAt(s: SkillState): number;
export function isDue(s: SkillState, now: number): boolean;
export function statusOf(s: SkillState | undefined): 'not-started' | 'learning' | 'getting-there' | 'strong' | 'mastered';

// src/mastery/checkpoint.ts    (section 8.1)
export function emptyCheckpoint(): Checkpoint;
export function currentModel(cp: Checkpoint, attempts: readonly AttemptEvent[], mocks: readonly MockEvidenceInput[],
  opts: ModelOptions, clock: DayClock, now: number): LearnerModel;   // folds everything after cp.settledThrough
export function settle(cp: Checkpoint, attempts: readonly AttemptEvent[], mocks: readonly MockEvidenceInput[],
  before: number, opts: ModelOptions, clock: DayClock): Checkpoint;
export function mergeCheckpoints(a: Side, b: Side, opts: ModelOptions, clock: DayClock): Checkpoint;

// src/mastery/review.ts       (sections 3 and 4)
export function buildItemIndex(lessons: readonly Lesson[]): ItemIndex;
export function buildDailyMix(input: MixInput): MixPlan;
// src/mastery/mistakes.ts     (section 5)
export function mistakeBank(attempts: readonly AttemptEvent[], clock: DayClock, now: number): Mistake[];
// src/mastery/motivation.ts   (section 6)
export function xpOf(runs: readonly Run[], clock: DayClock): number;
export function levelOf(xp: number): { level: number; xpIntoLevel: number; xpForNext: number };
export function practiceDays(runs: readonly Run[], clock: DayClock): ReadonlySet<number>;
export function dayStreak(days: ReadonlySet<number>, today: number, clock: DayClock, base: StreakBase): StreakView;
export function weekGoal(days: ReadonlySet<number>, week: number, goalDays: number, clock: DayClock): WeekGoalView;
export function badgesEarned(view: BadgeInputs): string[];
// src/mastery/placement.ts    (section 7)
export function createPlacement(tracks: readonly Track[], start: 'new' | 'some' | 'grade1-plus', seed: number): PlacementState;
export function nextProbe(state: PlacementState): Probe | null;
export function recordProbe(state: PlacementState, result: ProbeResult): PlacementState;
export function placementOutcome(state: PlacementState, now: number): PlacementOutcome;
```

Everything above is deterministic: the same inputs give the same output, which is what lets section 11 test
it exhaustively.

---

## 3. Where review questions come from

Review must be able to ask a fresh question on any skill, many times. The rule: **review a skill with the
questions of the lessons that teach it.**

`buildItemIndex(lessons)` maps each skill to every question (practice and challenge pools) in reviewed lessons
whose `skill` is that skill, keeping the lesson id, question id, whether it is generated, and which pool it is
in. When building a mix:

1. Only lessons the learner has **completed or been placed into** are used. A learner is never reviewed on
   material from a lesson they have not met.
2. **Generated questions first.** Each use gets a new seed, `hash(day, skill, slot)`, so supply is unlimited and
   the same day's mix is the same on reload. The seed is recorded in the `AttemptEvent` as now, so the question
   can be replayed exactly.
3. Prefer the **challenge pool** (the authoring guide says challenge questions are "the same difficulty as the
   last practice question", i.e. a check, not teaching), and the most advanced completed lesson that teaches the
   skill, rotating between lessons so the learner sees variety.
4. **Authored questions** are rotated: least recently asked first (by question id in the attempts), and not one
   asked in the last 3 days if any other is available. If every one was asked recently, repeat the oldest.
5. The answer is recorded with the **source lesson's id**, the source question id, and step `practice` (the Mix
   behaves like practice: hint and second try). It therefore passes the sync route's known-lesson check and
   the database's dedupe key unchanged.

**Gap: terms.** The five `terms.*` skills have only authored questions (9 per lesson, often 2 or 3 per skill), so
their reviews will repeat questions within a few weeks. Build task G1 adds a `term-meaning` generator that draws
"what does this term mean?" choices from the glossary (Term Blitz already builds such cards in
`src/games/term-blitz/cards.ts`). Until then, repetition with spacing is acceptable. `bar-conventions` and
`find-features` stay authored.

Building a playable question from an index entry needs the lesson player's question resolution, which is
inside `machine.ts`. Task M3 moves it into `src/lesson/player/resolve.ts` (same behaviour, its own tests) so
the Mix and the placement test use exactly the code lessons use.

---

## 4. The Daily Mix

### 4.1 What a learner sees each day

One card at the top of the home page: **Today's mix, about 5 minutes**. Inside:
- **Fix-ups:** up to 2 questions they got wrong on an earlier day (section 5);
- **Reviews:** skills that are due, most overdue first;
- **Weak spots:** skills with accuracy under 0.6 not practised today;
- and at the end, **one suggested next lesson** (the existing `nextLesson()` target), offered, never started
  automatically.

Questions work like lesson practice: instant feedback with the reason, a hint and a second try after a first
wrong answer. The mix is interleaved (no two questions in a row on the same skill, strands alternated where
possible), opens with a skill the learner is strong in, and ends on one too, so it starts easy and finishes on a
success.

### 4.2 Length

The mix is planned in seconds, not question counts, with a budget of **300 seconds** and these estimates per
question type (including reading the feedback):

| Type | Seconds |
| --- | --- |
| multiple-choice, note-on-stave, spot-mistake, find-in-passage, by-ear, play-keyboard | 20 |
| ordering, complete-bar, tap-rhythm | 25 |
| match-up, place-bar-lines, fix-beaming, write-key-signature | 30 |

That gives about 12 to 15 questions. The estimates live in `params.ts` and should be replaced by the median
`msTaken` per type once there is real data (the device already records it).

### 4.3 How it is built (`buildDailyMix`)

1. Collect candidates in priority order: fix-ups (oldest first, at most 2), due skills (earliest due time
   first; ties by lower strength), weak skills, and only if those fill less than half the budget, **warm-up**
   skills (the ones that will be due soonest).
2. One question per skill, except **two** for a weak skill and two when a success could make the skill mastered
   (half-life would reach 16 days): the confirming session of rule 2.6.
3. At most 3 questions per skill in one mix.
4. Fill to the budget, then order as in 4.1.
5. The plan is a pure function of the learner's state, the date and the item index, so it is the same if the page
   reloads, and a half-done mix resumes where it stopped (position kept on the device).

The rough simulation (appendix B) showed **ordering by "most overdue first" kept more skills alive than "weakest
first"**, which can trap the mix on the same hard skills every day.

### 4.4 How it adapts

- **Two wrong in a row on one skill:** that skill's remaining questions are dropped for today, and the end screen
  offers the lesson's recap card ("Look at this again") rather than more questions. Its half-life has already
  been halved, so it comes back tomorrow.
- **Doing well** does not make the mix longer. It finishes at the budget.
- **Stopping early** is always fine. Answers given so far count. There is no penalty and no "you didn't finish".
- **A big backlog** (more due than fits): the rest waits for tomorrow. The learner is never shown a count of
  overdue items. While a backlog exists, the home page puts the mix above the next lesson and labels the lesson
  "after your mix"; lessons stay open (nothing is locked). The simulation showed that without this soft
  ordering, a learner who does a new lesson every day builds up more reviews than five minutes can cover and
  review success falls.
- **A new learner** (fewer than 3 skills started): no mix card; the existing "Continue" card leads.

### 4.5 When nothing is due

The card says "All caught up. Nothing to review today." with the next lesson as the main button and a small
"Quick warm-up (2 minutes)" built from warm-up skills. The games are offered as they are now. Nothing is made
"due" just to fill the day.

### 4.6 After the mix

An end screen with a plain summary ("12 answers. 9 right first time. 3 skills got stronger."), the suggested
next lesson and "Back to home". It never moves on by itself (ICO standard 5 advises "requiring children to make
an active choice" rather than features that "automatically extend use"). A second mix the same day is allowed
("Another round", warm-up skills only) and earns the normal XP, nothing extra.

---

## 5. The mistake bank

Derived from the answers already stored. **No new storage.**

**What is kept.** A run whose first answer was wrong, in a lesson (practice or challenge), the Daily Mix, or the
placement test, with its lesson id, question id, seed, skill and time. That includes questions put right after a
hint: the learner needed help, so it is worth one more look. Timed-out challenge questions are not kept (the
player records no answer for them, so there is no evidence of a misunderstanding). Mock test questions are not
kept (their answers are not attempts; the mock's per-skill result feeds the skill instead).

**For how long.** 30 days, or until cleared, whichever comes first. At most 30 open mistakes; beyond that the
oldest drop out (the skill's own state still brings the topic back).

**Cleared when** either:
- the same question (same lesson, question id and seed) is later answered right first time, or
- two later sessions on that skill, on different days, are successes (the idea is fixed even if that exact
  question never came back).

**How they come back.**
1. Not the same day (the hint and second try already happened; asking again at once tests short-term memory).
2. From the next day, as a **fix-up** in the Daily Mix, at most 2 per mix: the **exact same question**, replayed
   from its seed, labelled "Fix-up: you missed this on Tuesday".
3. If the fix-up is answered wrong again, it next returns as a **fresh question on the same skill** (a new seed),
   so the learner is not just memorising one answer.
4. If the lesson file has changed so the question no longer exists, a fresh question on the skill is used. (If a
   generator's parameters changed, the old seed draws a different question; that is acceptable.)

There is no page listing a learner's mistakes. The home card shows a count ("2 fix-ups") and that is all:
a list of failures is not motivating for an 11-year-old.

---

## 6. Motivation

### 6.1 Principles

The ICO Children's Code standard 13 is about nudges that lead children to give unnecessary personal data or weaken
their privacy; its guidance also encourages "nudging children in ways that support their health and wellbeing",
such as taking breaks. Standard 5 (detrimental use of data) names "reward loops, continuous scrolling,
notifications and auto-play" as "sticky" features, says rewards are not banned but must be weighed for their
effect on children, and recommends pause mechanisms so children can "take a break at any time without losing
their progress". (Sources: [ICO standard 13](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/13-nudge-techniques/),
[ICO standard 5](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/5-detrimental-use-of-data/).
This is an engineer's reading, not legal advice; it belongs in the legal check already outstanding, backlog
item 24.)

So the rules for every motivation feature:
- **Rewards follow learning, not time on the site.** XP comes from answering, goals are met in five minutes.
- **Nothing can be lost by resting.** Streaks forgive, XP and badges never go down, mastered never goes away.
- **No messages outside the site.** No notifications, no emails, no reminders. (Under-18s have no email
  anyway; adult marketing email, when built, never mentions streaks or progress.)
- **No comparison with other people.** No leaderboards, no "top 10%", no friends, nothing public.
- **Every session has an end** and the site says so ("Done for today").
- **Same experience for every age.** The age band is never used for motivation.
- Celebrations follow the existing **Sound** and **Reduced motion** settings.

### 6.2 XP and levels

**XP per question** (per run): right first time 10; right after the hint 6; wrong 3 (effort counts: trying is
never worth nothing). After 20 runs on the same skill in one local day, further runs on it earn 1 XP (stops
grinding one easy skill). **+50 XP** the first time a skill becomes mastered. **+100 XP** for meeting the weekly
goal. No XP for speed.

**Levels:** level `n` starts at `50 * n * (n - 1)` XP: Level 2 at 100, 3 at 300, 4 at 600, 5 at 1000, 10 at 4500,
20 at 19000. A Daily Mix earns about 100 to 150 XP, so Level 2 comes on day one and Level 10 after about a month
of regular use. Levels are numbers ("Level 7"); question 12.4 asks whether to name them.

### 6.3 Practice days, weekly goal, streak

**Practice day:** a local day with at least 10 runs (about one Daily Mix or one lesson). One rule feeds both the
goal and the streak.

**Weekly goal (the headline):** practise on N days a week, Monday to Sunday (the same week as
`startOfWeek` in `activity.ts`). The learner picks 2, 3 or 5 days; default 3. Shown as "2 of 3 days this week"
with seven day marks. "Weeks in a row" counts consecutive weeks with the goal met. Meeting it gives +100 XP and
counts towards badges. Missing it says nothing negative; next Monday is a fresh week.

**Day streak (secondary, can be hidden):**
- Counts consecutive practice days.
- **Weekly freeze:** each Monday-to-Sunday week covers one missed day automatically. The learner does nothing; no
  purchase, no tapping, no earning it. The day shows as "rest day".
- Today never breaks a streak (the day is not over), as now.
- When a streak ends, the site does not say so. It shows "Start a new streak today" and keeps **best streak**.
- A setting, **Show my day streak**, hides it everywhere (default on; question 12.3).

This replaces `streak()` in `progress-view/activity.ts` on the home page; the old function can stay for tests.

### 6.4 Badges

Badges are earned once and kept. Each is based on something that only ever goes up, so it can never be taken away.

| Badge | Earned when |
| --- | --- |
| First steps | first lesson complete |
| First mix | first Daily Mix finished |
| Placed | placement test finished |
| Unit complete (one per unit) | every lesson in a unit complete |
| Grade complete (one per grade) | every lesson in a grade complete |
| First mastered skill | one skill mastered |
| 10, 25, 50 skills mastered | as named |
| Goal met | weekly goal met once |
| 4 weeks, 12 weeks | weekly goal met in that many weeks (not necessarily in a row) |
| Steady 7, Steady 30 | best day streak 7 or 30 |
| Welcome back | practising again after 14 or more days away (a positive message, never a guilt one) |
| Mock pass | a mock test passed |

Unearned badges are not shown as a wall of locked grey shapes (that is a collecting compulsion). The badges page
shows earned badges, and a collapsed "Ways to earn badges" list in words.

### 6.5 What is shown, and what is deliberately not built

**Shown:** today's mix; this week's goal with day marks; day streak (if not hidden) and best streak; level and XP
to the next level; strand meters by skill status; skill statuses on unit pages and the progress page; badges;
a short end-of-mix summary.

**Not built:**
- leaderboards, friends, sharing, public profiles, any comparison with other learners;
- notifications, emails, reminders, "your streak is in danger", countdowns to midnight;
- lives, hearts or anything that stops a learner for making mistakes;
- paid or earned freezes, gems, shops, random rewards, loot boxes;
- XP for speed, "perfect" pressure, or a percentage score on the mix;
- time-on-site as a goal; automatic start of the next activity;
- any message that frames rest as failure ("You lost your streak!").

---

## 7. Placement test

For a newcomer who already knows some theory: about 10 minutes, existing question types and generators, and it
places them in the course.

### 7.1 The learner's view

- Offered on the welcome screen ("Know some theory already? Find your level, about 10 minutes") and at the top of
  `/learn` until the learner has finished 3 lessons or taken it. Settings has "Take the placement test again".
- First screen: "Which sounds most like you?" *I'm new to music theory* (skips the test, goes to lesson 1),
  *I can read some notes and rhythms*, *I've done Grade 1 or more*. The answer only chooses where to start. It is
  not stored.
- Then quick questions, one at a time, no hints, no timer. Answers are not marked one by one (no red crosses in a
  test meant to find a level); a neutral "Next".
- "That's enough, place me now" is always available; the result uses what has been answered.
- Result screen in words: "You're ready to start at **G major and key signatures**. We've marked 14 lessons as
  done; you can open any of them." Then "Start" or "Back home".

### 7.2 How it decides (pure, `src/mastery/placement.ts`)

**Tracks.** Lessons in teaching order, one track per strand across grades: today rhythm (3 Start here + 10 Grade
1), pitch (9 + 5), scales and keys (4), intervals (1), harmony (1), terms (4). Grades 2 and 3 join the ends of the
tracks when they exist.

**Probes.** A probe tests one lesson: 2 questions from its **challenge pool** (generated preferred; quick types
preferred; tapping and listening only when the lesson has nothing else), on different skills where possible.
Both right: pass. Both wrong: fail. One each: a third question decides.

**Search.** Per track, a binary search for the frontier: probe the middle lesson; pass means everything before it
in the track is treated as known and the search moves up; fail moves down. The starting point comes from the first
screen (*some*: about a third of the way along each track; *Grade 1 or more*: the last Grade 1 lesson). A track
whose prerequisites (the lessons' `prerequisites` field) were not placed is skipped: no interval probes for
someone who placed below the major scale.

**Size.** Today about 15 probes of 2 or 3 questions, about 35 questions at 10 to 20 seconds each: 8 to 10 minutes.
Hard stop at 12 minutes or 45 questions.

### 7.3 What it writes

- **Skills.** Skills of placed lessons that were tested and answered right: half-life 8 days, accuracy 0.9
  (Strong; due in 4 days). Skills of placed lessons that were not tested: half-life 3 days, accuracy 0.75 (due in
  a day and a half). Either way the Daily Mix **confirms them in the first days**, and they can become mastered
  after confirming reviews. Skills answered wrong in the test are not placed. `source = 'placement'`.
- **Lessons.** Placed lessons saved as `complete` with `bestScore: null` (no challenge was taken), so the course
  map and "Continue" move on (question 12.5). The existing merge rules mean this can never lower anything.
- **Answers.** The test's answers are recorded as attempts under their source lessons, step `challenge`, and the
  placement time becomes the summary's settled point, so they are not counted twice (section 8.1).
- **A retake** can only add: it never lowers a skill or a lesson.

---

## 8. Data

### 8.1 Why a saved summary is needed: checkpoints

Section 1 showed that old answers drop off (2000 on the device, 1000 to a new device). The model is a fold: start
from a state and apply each session in time order. So it can be saved part-way.

A **checkpoint** is the skill states (and the motivation totals, 8.3) **as of** a time `settledThrough`. The
current model is: start from the checkpoint and fold every answer newer than `settledThrough`.

- **Settling:** on each app open, answers older than **7 days** are folded into the checkpoint and
  `settledThrough` moves forward. Seven days leaves time for an offline device's answers to arrive; answers older
  than the settled point that arrive later are ignored by the model (they are still stored). Before the device
  trims old answers past its 2000 cap, it settles at least up to the newest answer it is about to drop.
- **A new device** gets the account's checkpoint and the newest 1000 answers, which cover the last 7 days unless a
  learner gives more than about 140 answers a day for a week.
- **The account keeps the checkpoint with the later `settledThrough`**; an older one sent by a slow device is
  ignored (database trigger, 8.4).
- **Guest merge** ("Add this device's progress?"), `mergeCheckpoints`: bring both sides up to the later settled
  point, then per skill keep the stronger state (earliest `masteredAt` wins), **add** the two XP totals, take the
  higher best streak and weeks-met, and join the badge lists. Never lowers anything, never counts an answer twice.

### 8.2 On the device

| Key | Holds | Notes |
| --- | --- | --- |
| `mtn:v1:mastery` | the checkpoint: skill states, totals, badges, settled point, version | new |
| `mtn:v1:mix` | today's mix plan and position | new; device only, rebuilt if missing |
| `mtn:v1:attempts`, `mtn:v1:progress`, `mtn:v1:mock-results` | as now | unchanged |
| `mtn:v1:settings` | adds `showStreak` | device setting (contract change to `LearnerSettings`, task M8) |

Both new keys must be added to `PROGRESS_STORAGE_KEYS` in `src/sync/local-cache.ts` so that signing out wipes
them, guest progress set aside includes them, and "Clear everything on this device" clears them.

The weekly goal choice lives in the checkpoint's totals, not settings, so it follows a signed-in learner between
devices.

### 8.3 What is new about a learner, and why it is acceptable

Per skill: half-life, accuracy, last practised time, session and lapse counts, mastered time, source. Per learner:
XP, best and current streak, weeks the goal was met, chosen weekly goal, badge ids, placement time. All of it is
learning progress about the learner's own use of the site, of the same kind already held in `attempts` and
`lesson_progress`, and all of it can be computed again from the answers. No free text, no contact details, no
inferred traits (no "ability score", no age use, no profiling for anything but choosing review questions).

### 8.4 Account: migration 0007 (future)

> **As built (D1/D2, Dec 2026):** `supabase/migrations/0007_mastery.sql` stores the checkpoint as **one row per
> learner** (`public.mastery_checkpoints`: skills as a checked JSON object, totals as columns), not the two tables
> below, so a checkpoint is always written and read whole with one settled point. Writes go only through
> `save_my_checkpoint(cp, base_revision)`; the trigger keeps the later checkpoint and lowers nothing (the same rule as
> `reconcileCheckpoints` in `src/sync/checkpoint.ts`). Sync kind `checkpoint` is pending in `src/sync/wire.ts` until
> the owner applies 0007 (`supabase/README.md`, "Apply 0007"). The sketch below is kept for the reasoning.

Two tables, planned in `docs/accounts-and-data.md` ("Later phases add `skill_mastery` ... `achievements`"). The
plan's `review_queue` is **not needed**: what is due is computed from `skill_mastery`. `achievements` becomes a
column (badge ids in `learner_totals`), because badges never go away and one row is simpler than many.

Additive and idempotent like 0003 and 0005: no existing table, column or function changes shape, except that
`export_my_data()` is replaced to include the new tables. Must run as `postgres` after 0005 (guard like 0005's).

```sql
-- skill_mastery: one row per user and skill. The checkpoint of section 8.1.
create table if not exists public.skill_mastery (
  user_id          uuid not null references auth.users (id) on delete cascade,
  skill            public.skill_id not null,
  half_life_days   double precision not null check (half_life_days between 0.25 and 365),
  accuracy         double precision not null check (accuracy between 0 and 1),
  last_at          timestamptz not null,
  sessions         integer not null default 0 check (sessions between 0 and 1000000),
  lapses           integer not null default 0 check (lapses between 0 and 1000000),
  mastered_at      timestamptz,
  source           text not null default 'practice' check (source in ('practice', 'placement')),
  settled_through  timestamptz not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  primary key (user_id, skill)
);

-- learner_totals: one row per user.
create table if not exists public.learner_totals (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  settled_through    timestamptz not null,
  xp_settled         integer not null default 0 check (xp_settled between 0 and 100000000),
  streak_days        integer not null default 0 check (streak_days between 0 and 100000),
  streak_last_day    date,
  best_streak_days   integer not null default 0 check (best_streak_days between 0 and 100000),
  goal_weeks_met     integer not null default 0 check (goal_weeks_met between 0 and 10000),
  goal_run_weeks     integer not null default 0 check (goal_run_weeks between 0 and 10000),
  goal_last_week     date,
  weekly_goal_days   smallint not null default 3 check (weekly_goal_days between 1 and 7),
  badges             text[] not null default '{}' check (private.badges_ok(badges)),
  placement_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
```

Rules in the database, not only the app:
- `private.badges_ok`: at most 200 entries, each `^[a-z0-9]+(-[a-z0-9]+)*$` and at most 60 characters.
- **skill_mastery before update:** if `new.settled_through < old.settled_through`, skip the update (return null);
  `mastered_at` keeps the earliest non-null value (`least` ignores nulls).
- **learner_totals before update:** if `new.settled_through < old.settled_through`, keep the old settled columns
  but still accept `weekly_goal_days`; `best_streak_days` and `goal_weeks_met` never decrease (`greatest`);
  `badges` is the union of old and new (never loses one); `placement_at` keeps the earliest.
- **Caps** (same `private.bump_write_counter` and `lock_user_rows` pattern as 0005, constants in new
  `private.cap_*` functions): skill_mastery at most 1000 rows per user (about 400 skills are expected by Grade 8)
  and 2000 writes an hour; learner_totals 500 writes an hour (one row by its primary key). Errors 53400 and 54000
  as in 0005.
- **RLS on and forced**; policies select, insert and update own rows for `authenticated`; nothing for `anon`; no
  delete policy (deleting the account cascades).
- **Grants:** `revoke all` from public, anon, authenticated; then `select`, and `insert`/`update` on the data
  columns only (not `created_at`, `updated_at`); `service_role` select, insert, update, delete.
- **`export_my_data()`** gains `skill_mastery` and `learner_totals` sections; `src/accounts/export-file.ts`
  (`EXPORT_SECTIONS`, `LIST_SECTIONS`) and its README text gain them too.
- **Tests** in `src/db` (PGlite), mirroring the P1-01 acceptance list: user A cannot read or write B's rows;
  signed-out reads nothing; a stale `settled_through` changes nothing; `mastered_at`, best streak, weeks met and
  badges never go down; caps refuse over the limit; `delete_my_account()` leaves no row; export returns only the
  caller's rows.

**Sync.** New wire kinds `mastery` (up to 100 rows a request) and `totals` (1) in `src/sync/wire.ts`, the outbox
and the sync route; the snapshot (`GET /progress`) adds both tables; the skill id pattern matches
`skillIdSchema`. A checkpoint is written at most once per app open after settling, so this is a few dozen row
writes a day. Until 0007 is applied, the app keeps checkpoints on the device only (like the four question types
before 0003), and everything works signed out exactly as signed in.

**No change** is needed to `attempts` (review answers use source lesson ids and existing steps), to
`lesson_progress` (`mastered` already exists and cannot go backwards), or to settings (`showStreak` stays on the
device).

### 8.5 Do the 0005 caps still allow the review volume?

| Write | Expected | Cap | Verdict |
| --- | --- | --- | --- |
| attempts, Daily Mix | 12 to 15 a day | 240 a minute, 5000 an hour, 30000 a day | fine |
| attempts, busy day (mix, 3 lessons, placement) | about 150 | as above | about 0.5% of the daily cap |
| sync requests | outbox batches of up to 200 | 1800 an hour | fine |
| lesson_progress, placement | up to about 40 rows at once (one batch, `LIMITS.syncLessons` is 100) | 1500 writes an hour, 1000 rows | fine; 270 lessons planned in total |
| lesson_progress, mastered upgrades | a few a week | as above | fine |
| skill_mastery | up to 65 rows now, about 400 by Grade 8, once per app open | 2000 writes an hour, 1000 rows (0007) | fine |
| snapshot | newest 1000 attempts | covers the 7-day settle window up to about 140 answers a day | fine; the checkpoint covers the rest |

### 8.6 Data minimisation: keep fewer raw answers

`attempts` rows are kept forever today and the learner cannot delete them (append-only). Once checkpoints exist,
answers older than a year add nothing the model needs. Question 12.7 recommends a scheduled clean-up of attempts
older than 13 months, which reduces what is held about children without losing any progress.

---

## 9. Phone UI outline (390 px first)

**Home, returning learner** (`home-view.tsx`), top to bottom:
1. **Today's mix** card: "About 5 minutes", chips with icon and word ("4 reviews", "2 fix-ups"), a 44 px
   **Start mix** button. Done state: tick icon and "Done for today. A new mix tomorrow." with a small "Another
   round". Caught-up state as in 4.5. Hidden for a learner with fewer than 3 skills.
2. **Next up**: the existing Continue card ("after your mix" while a backlog exists).
3. **This week** (replaces Week card): goal "2 of 3 days" and seven day marks, Monday to Sunday, each a different
   **shape** with a text label: filled circle with tick (practised), half-moon (rest day), empty ring (not yet),
   dot under today. Day streak (flame icon, number, "best 12") unless hidden. Level: "Level 6" and a bar with
   "240 XP to Level 7" in words.
4. **Strands**: one segmented bar per strand: mastered (solid), strong (dense hatch), getting there and learning
   (light hatch), not started (outline); text underneath, e.g. "3 mastered, 2 strong, 1 learning, 4 to start. 2
   ready for review." Links to the progress page.
5. **New badge** card if one was earned in the last 7 days.
6. Recent lessons and practice cards as now. "Worth another look" is removed (fix-ups and weak spots in the mix
   replace it).

**Progress page** (`/progress`, new, linked from the home cards and from `/learn`; the five navigation items in
`src/components/site/nav-items.ts` stay as they are): skills by strand with status word, a strength bar,
"Ready for review" tag and a link to the lesson; badges earned and "Ways to earn badges"; level and weeks with the
goal met.

**Learn:** the course map's existing mastered star appears once lessons are mastered. Unit pages list the unit's
skills with their status. The "Find your level" card for newcomers (section 7.1).

**Mix player** (`/mix`, no site navigation, like a lesson): progress "3 of 12" (text and `aria-valuetext`), a
small text tag per question ("Fix-up", "Review: treble clef lines"), the lesson player's question stage, the end
screen of 4.6.

**Settings:** a "Goals" section: weekly goal (2, 3 or 5 days, radio buttons), "Show my day streak" switch,
"Take the placement test again". Sound and Reduced motion already govern celebrations.

**Accessibility, for every piece above:**
- Status never by colour alone: every status has a word and a shape or pattern.
- Meters and bars have text equivalents (a visually hidden sentence, or `role="img"` with an `aria-label` that
  says the counts); progress bars use `aria-valuetext` in words.
- A new badge or level is announced in a polite live region; focus is not moved.
- Reduced motion (the existing setting and the device preference): no confetti, no count-up of XP, no pulsing
  flame; the end state appears directly.
- All buttons at least 44 px; everything works by keyboard with visible focus; the axe checks in `npm run e2e`
  stay at zero.

---

## 10. Build tasks

Each sized for one sub-agent, in its own worktree, owning the folders named. Model per `docs/handover.md` section
6 (Sonnet unless stated). "After" lists dependencies.

| # | Task | Owns | After | Model |
| --- | --- | --- | --- | --- |
| M1 | Mastery core: `types`, `params`, `model` (runs, quality, sessions, apply, recall, strength, due, status), `checkpoint` (fold, settle, merge). Property tests (section 11) | `src/mastery/{types,params,model,checkpoint}.ts` and tests | none | Sonnet (Opus reviews the merge rules) |
| M3 | Extract question resolution from the player into `src/lesson/player/resolve.ts` with no behaviour change; `buildItemIndex` | `src/lesson/player/resolve.ts`, `machine.ts` (import only), `src/mastery/review.ts` (index part) | M1's types | Sonnet |
| M5 | Motivation functions: XP, levels, practice days, streak with weekly freeze, weekly goal, badges | `src/mastery/motivation.ts` | M1 | Sonnet |
| D1 | Migration `0007_mastery.sql` and its PGlite tests; `supabase/README.md` "Apply 0007" | `supabase/migrations/0007_*`, `src/db/*mastery*` | M1's types frozen | **Opus** (security design, like P1-01) |
| M2 | Simulated-learner harness and the parameter report (section 11) | `src/mastery/sim/**` | M1 | Sonnet |
| M4 | Mistake bank and `buildDailyMix` | `src/mastery/{mistakes,review}.ts` | M1, M3 | Sonnet |
| M9 | Placement engine (pure): tracks from lessons, probes, search, outcome | `src/mastery/placement.ts` | M1, M3 | Sonnet (Opus reviews the search) |
| M6 | Device store and hooks: `mtn:v1:mastery` and `mtn:v1:mix`, settle on open, settle before trimming, `useLearnerModel`; add keys to `PROGRESS_STORAGE_KEYS` | `src/mastery/store.ts`, `src/mastery/hooks.ts`, one line in `src/sync/local-cache.ts`, a hook in `src/lesson/progress/local.ts` | M1, M5 | Sonnet |
| M11 | Lesson mastered upgrade (write `'mastered'` when all skills mastered) and unit-page skill lists | `src/progress-view/**`, `src/components/site/unit-view.tsx` | M6 | Sonnet |
| M7 | Mix player: `/mix` route, session reducer reusing practice rules, end screen, `TodayCard` component | `src/mix/**`, `src/app/mix/**` | M3, M4, M6 | Sonnet |
| M8 | Motivation UI: home layout (inserts `TodayCard`), This week card, strand meters, badges, `/progress`, Settings "Goals", `showStreak` setting | `src/components/site/home/**`, `src/app/(site)/progress/**`, `src/settings/**`, `LearnerSettings` in `contracts.ts` (contract change: optional field, default true) | M5, M6, M7's `TodayCard` | Sonnet |
| M10 | Placement UI and writes (lessons complete, skill seeds, answers) | `src/placement/**`, `src/app/placement/**`, welcome and `/learn` cards | M6, M7, M9 | Sonnet |
| D2 | Sync of checkpoints: wire kinds, outbox, sync route, snapshot, guest merge, export file | `src/sync/**`, `src/accounts/progress/**`, `src/accounts/export-file.ts` | D1, M6 | Sonnet (Opus reviews) |
| G1 | `term-meaning` generator from the glossary for terms reviews | `src/lesson/generators/term-meaning/**`, its doc entry | none | Sonnet |

**Can run in parallel:**
- Wave 1: M1, G1 (and D1 once M1's types are agreed; they can be agreed in M1's first commit).
- Wave 2: M3, M5, M2, D1.
- Wave 3: M4, M9, M6.
- Wave 4: M7, M11, then M8 (needs `TodayCard`), M10, D2.

With the usage window in mind, no more than three agents at once (handover section 6). Every UI task must take
phone-size screenshots in a real browser and pass `npm run e2e` (CLAUDE.md rules 1, 2, 10). Nothing here needs a
new npm dependency.

---

## 11. Test strategy

**Unit and property tests for the model (M1).** No property-testing library is installed; use loops over seeded
random inputs from `createRng` (`src/engine/rng`), thousands of cases per property, and a fixed seed so failures
reproduce. Properties that must hold:
- Strength and recall are always within 0..1; recall at `lastAt` is 1; both never increase as time passes with no
  new evidence.
- A success never lowers the half-life; a lapse never raises it; half-life stays within 0.5..180.
- Reviewing immediately after a success barely changes half-life (spacing near 0); reviewing on time doubles it.
- `masteredAt` once set is never cleared or moved later, whatever evidence follows.
- Mastered needs a confirming session: no sequence of single-run sessions can master a skill.
- Order independence where promised: splitting answers across a checkpoint at any point
  (`settle` then fold the rest) gives the same state as folding all at once.
- Merging is commutative, never lowers a skill's strength below either side, never loses a mastered time or
  badge, and adds XP without counting any answer twice.
- Hint detection: a wrong then right pair on the same question is quality 0.4; a pair more than 10 minutes apart
  is two runs.
- Determinism: same inputs, same output, for every exported function.

**Worked examples** written out by hand in the tests (the lesson-to-mastered week in 2.6; a lapse and recovery;
a placed skill confirmed), so a reader can check the arithmetic.

**Daily Mix and mistake bank (M4):** budget never exceeded by more than one question; no two adjacent questions on
one skill; at most 2 fix-ups; never a skill from a lesson not completed or placed; same plan for same inputs;
nothing invented when nothing is due; a mistake clears by both routes; a mistake never returns the same day.

**Simulated learners over weeks (M2).** A harness that plays imaginary learners through 8 weeks: each has a hidden
"true memory" for each skill that grows with spaced success and decays over time, separate from the model, and
answers questions with a chance of guessing. Learner types: keen (5 days a week), regular (3), on-off (two weeks
on, one off), returning after a month away, fast and slow learners. For each, the report gives review success rate
(target 70 to 85%), daily mix size, skills mastered by week 2 and 3, the true recall of mastered skills 30 days
later, and whether backlogs clear. It runs in CI as an ordinary test with fixed seeds, asserting broad bounds, and
a script prints the full table so the owner can see the effect of a parameter change. Appendix B is the
throwaway version of this.

**Real browser (M7, M8, M10):** e2e for: a mix from start to end on a phone; resuming a half-done mix after reload;
the caught-up state; placement end to end landing on the right lesson; reduced motion shows no animation; axe at
zero; screenshots at 390 x 844 read by the agent.

**Database (D1):** the PGlite tests listed in 8.4.

---

## 12. Questions for the owner

1. **Is "mastered" right at about a week of spaced reviews?** Rule: half-life 16 days, good accuracy, and a
   two-question confirmation, which a lesson plus three short reviews (days 1, 3 and 7) usually reaches.
   *Recommendation: yes. It is achievable inside the Phase 2 gate (weeks two and three) and still means "remembered
   over a week, not just today".*
2. **Daily Mix length: 5 minutes?** *Recommendation: yes, fixed at 5 minutes with "Another round" optional. Short
   and finishable is what brings children back; a longer default would feel like homework.*
3. **Streak: show it by default, and what is the headline?** *Recommendation: the weekly goal ("2 of 3 days") is
   the headline; the day streak is smaller, forgiving (one automatic rest day a week, no "streak lost" message),
   shown by default and easy to hide in Settings.*
4. **Level names.** Plain numbers ("Level 7"), or musical names (for example tempo words, Largo to Prestissimo)?
   *Recommendation: plain numbers. Tempo words are content the learner is being taught, and an order of tempo words
   as ranks could confuse that teaching.*
5. **What the placement test does to lessons.** Mark placed lessons as complete (with no challenge score), or leave
   them not started and only move the "Continue" target? *Recommendation: mark them complete, so the course map
   and progress make sense; the learner can still open any of them, and their skills are confirmed by the Daily
   Mix within days.*
6. **Should games count as evidence for skills?** (Note Rush is note reading, Key Hunt is key signatures.)
   *Recommendation: not in Phase 2. Games are timed and played for fun; counting them would bring speed pressure
   into the mastery model. Revisit once the model has run with lessons and the mix.*
7. **Keep raw answers for 13 months, then delete them?** The saved summary keeps all progress.
   *Recommendation: yes; it reduces the data held about children. It needs a scheduled database job (Supabase
   cron) and a line in the privacy page; this joins the legal check (backlog 24).*
8. **Terms reviews will repeat questions until a terms generator exists.** Build `term-meaning` (task G1) from the
   glossary definitions you have already approved? *Recommendation: yes; the questions it asks would be "which term
   means ...?" using only glossary text, so no new music content needs your review beyond a sample.*
9. **Checking the numbers against real learners later.** The site has no analytics (and must hold no user id in
   any). *Recommendation: after launch, add an optional, anonymous count on the device of "predicted vs actual"
   review success per week, viewable only by the learner in Settings, and tune by asking a few test learners to
   read it out; no data leaves the device unless a privacy-friendly analytics service is chosen (P1-16 left that
   open).*
10. **Soft ordering when reviews pile up.** When more is due than one mix covers, the home page shows the mix above
    the next lesson and labels the lesson "after your mix". Nothing is locked. *Recommendation: yes. The rough
    simulation suggests that without it, a learner doing a new lesson every day ends up with more reviews than 5
    minutes can hold.*

---

## Appendix A: every number

| Name | Value | Section |
| --- | --- | --- |
| Run window (second try counts as the same question) | 10 minutes | 2.2 |
| Session gap | 30 minutes | 2.2 |
| Quality: right / slow right / right after hint / wrong | 1.0 / 0.85 / 0.4 / 0 | 2.2 |
| Slow threshold: multiple-choice / note-on-stave | 8 s / 10 s | 2.2 |
| Success / shaky thresholds | q >= 0.8 / q >= 0.5 | 2.4 |
| First half-life: success / shaky / lapse | 2 / 1 / 0.5 days | 2.4 |
| Growth on success | x(1 + spacing), at most x2 | 2.4 |
| Lapse | half-life / 2, at least 0.5 days | 2.4 |
| Accuracy averaging | 0.5 old + 0.5 new | 2.4 |
| Half-life cap | 180 days | 2.4 |
| Due | half the half-life (recall about 71%) | 2.5 |
| Status bands | learning < 4 days or accuracy < 0.6; getting there < 8; strong >= 8 | 2.5 |
| Mastered | half-life >= 16 days, accuracy >= 0.8, session of >= 2 runs with q >= 0.9 | 2.6 |
| Mix budget | 300 s | 4.2 |
| Fix-ups per mix | 2 | 4.3 |
| Questions per skill per mix | 1, or 2 (weak or confirming), at most 3 | 4.3 |
| Weak | accuracy < 0.6 | 4.1 |
| Authored question repeat gap | 3 days | 3 |
| Mistake lifetime / maximum open | 30 days / 30 | 5 |
| XP: right / after hint / wrong / mastered / weekly goal | 10 / 6 / 3 / 50 / 100 | 6.2 |
| XP soft cap | 1 XP after 20 runs on one skill in a day | 6.2 |
| Level n starts at | 50 n (n - 1) XP | 6.2 |
| Practice day | 10 runs | 6.3 |
| Weekly goal choices / default | 2, 3, 5 / 3 days | 6.3 |
| Free rest days | 1 per Monday-to-Sunday week | 6.3 |
| Placement: questions per probe / stop | 2 (3 if split) / 12 min or 45 questions | 7.2 |
| Placed tested / untested skill | half-life 8 d, accuracy 0.9 / 3 d, 0.75 | 7.3 |
| Settle window | 7 days | 8.1 |

## Appendix B: what the rough simulation showed

Before writing the numbers above, a throwaway script (not committed) played 200 to 300 imaginary learners per
setting through 8 weeks of Grade 1: one lesson (1 or 2 new skills) per active day, a 12-question mix, 3 or 5
active days a week, and a 15 to 20% chance of guessing right. It had two versions of the imaginary learner: in the
first, the learner's memory simply followed the model; in the second, each skill had a hidden memory of its own
that grows with spaced success and decays with time. Both learners are invented, so only the comparisons mean
anything:

- **Two questions per due skill with a 12-question mix could not keep up** (only 6 skills a day): almost every
  skill stayed due and reviews mostly failed. Hence one question per skill, two only when weak or confirming.
- **Without soft ordering** (first version), a learner doing a lesson every active day had a full mix every day
  by week 4 and review success was about 0.46 at 5 days a week (0.42 at 3); with a new lesson only after the mix
  cleared what was due, it rose to about 0.57 (0.48) and backlogs cleared.
- **Doubling beat x2.5** in the second version, on skills mastered (about 33 against 30 by week 8 at 5 days a
  week) and on true recall of mastered skills 30 days later (about 0.33 against 0.26).
- **Due at half the half-life** mastered far more skills than due at the full half-life (about 33 against 21),
  with similar long-term recall. Due at a third did slightly better again; M2 should test it properly before
  anything changes.
- **"Most overdue first" beat "weakest first"** for ordering reviews (about 22 against 13 skills mastered, first
  version).
- **One-question reviews are noisy** (guessing): imaginary learners who learned slowly were marked mastered on
  skills they had largely forgotten a month later, which is why mastering needs a two-question confirming session
  (rule 2.6).

Task M2 replaces this with a proper, tested harness and reports the table for the final parameters.

### Owner rulings, 7 Dec 2026

1. Mastered after about a week of spaced reviews: yes.
2. Daily Mix about 5 minutes: yes.
3. Weekly goal as the headline, forgiving and hideable streak: yes. Learners earn
   badges ("emblems" in the owner's words): they only ever go up, with no
   comparison with other learners.
4. Levels are plain numbers.
5. Placement marks earlier lessons complete: yes.
6. Games do NOT count as evidence for skills.
7. Delete raw answers after 13 months, keeping the skill summary: yes (to be
   confirmed at the legal check).
8. Build a terms generator from the approved glossary: yes.
9. Tune parameters only from anonymous on-device figures: yes.
10. When reviews pile up, show the Daily Mix above the next lesson; nothing locked.
