# Grades 2 and 3: platform contract and build notes

Written 7 December 2026 by task A1 (Claude Opus 5.5) on branch
`claude/p2-contracts`. It is the contract that tasks B1 to B5 build on, and
the brief for each of them. Read `docs/grades-2-3-plan.md` (especially the
owner rulings at its end) and `docs/expression.md` first: this document only
adds to them.

Contents: 1 Principles · 2 The data · 3 Engine functions · 4 Edits made
outside A1's folders · 5 Build notes B1 to B5 · 6 Database migrations ·
7 Musical questions for the owner · 8 Numbers to tune by ear

**In one paragraph.** Every change to `src/engine/types.ts` and
`src/engine/api.ts` is optional or additive, so every lesson file and every
test passes unchanged (checked: 226 test files, 6,292 tests). The new signs
are stored as they are printed. Pitches are always the written pitch, so an
8va passage stores the notes as written and the engine says how far they
sound above it. Multi-bar rests are drawing only: the bars stay in the data,
so timing and bar numbers never change. Six new engine functions
(`tupletGroups`, `beatInfo`, `countLength`, `describeBeat`, `semiStaccato`,
`octaveShifts`) are already implemented and tested, not stubbed, because
each is small and the tasks that follow need one shared definition. The Zod
schemas in lesson files still reject every new field until B2 opens them, so
nothing a learner sees can change before the build tasks land.

---

## 1. Principles

1. **Backward compatible.** Every new field is optional. A passage without
   them means, looks and sounds exactly as before. New union members are
   ignored by Grade 1 code until their build task implements them (section 4).
2. **Data is what is printed.** A sign is stored the way it appears on the
   page. Semi-staccato is staccato under a slur, or staccato with tenuto,
   because that is how it is printed; it is not a third value. An engine
   function (`semiStaccato`) recognises it, so audio and screen-reader text
   share one definition.
3. **Pitches are written pitches.** `NoteEvent.pitches` is what the stave
   draws. Under an 8va sign the sound is an octave higher; `octaveShifts`
   says so. Anything that sounds or compares pitches by ear must apply it.
4. **Drawing-only fields never change timing.** `multiBarRests` and the time
   signature `symbol` change only what is drawn and described.
5. **The order of rules matters less than one place for each rule.** Every
   new validation rule lives in `expression.validateExpression` (B2) or in
   `rhythm`'s validators (B1), and the Zod schemas call them, as today.

---

## 2. The data

Field by field, with the validation each task must add. "Rule N" continues
the numbering of `docs/expression.md` section 2 (rules 1 to 8 exist).

### 2.1 Time signature symbol (C and alla breve)

```ts
interface TimeSignature { beats; beatUnit; symbol?: 'common' | 'cut' }
```

- `'common'` draws C and is allowed only on 4/4. `'cut'` draws alla breve
  (¢, US "cut time") and is allowed only on 2/2. Anything else is a
  `TheoryError` from `rhythm`'s time validation (B1) and a schema error (B2).
- Every rhythm function treats `{4, 4, 'common'}` exactly as 4/4 and
  `{2, 2, 'cut'}` exactly as 2/2 (a test pins `beatInfo` for both).
- **Equality.** Code that compares time signatures field by field (for
  example "is this 2/2?") must compare `beats` and `beatUnit` only. B5 checks
  the question helpers for `toEqual`-style comparisons of whole time objects.
- Description (B3): "Time signature: common time (4 4)" and "Time signature:
  alla breve (2 2)"; US "cut time (2 2)".

### 2.2 Articulations: staccatissimo, strong accent, semi-staccato

```ts
type Articulation = 'staccato' | 'accent' | 'tenuto' | 'staccatissimo' | 'marcato';
```

- `'staccatissimo'`: the wedge. UK and US name "staccatissimo".
- `'marcato'`: the strong accent (^). UK name "strong accent", glossary id
  `strong-accent`. The Italian word *marcato* (Grade 3 term, "marked,
  accented") is a `words` entry, never this value. The id follows the plan;
  learners never see it.
- **Semi-staccato has no value of its own.** A note is semi-staccato when
  `expression.semiStaccato(passage)[bar][event]` is true, which is when:
  - it carries both `'staccato'` and `'tenuto'`; or
  - it is a note under a slur, and every note that slur covers (tie
    continuations aside, rests ignored, at least two notes) carries
    `'staccato'`.
  A slur that only *ends* on a staccato note is a phrase ending (the usual
  "slur then lift"), not semi-staccato. Which of the two printed forms the
  lessons teach is owner question 1 in section 7; the engine accepts both.
- Rule 9: a note may carry each articulation at most once, and not both
  `'staccato'` and `'staccatissimo'`, nor both `'accent'` and `'marcato'`.

### 2.3 Dynamic accents: fp, sf, sfz

```ts
type DynamicAccent = 'fp' | 'sf' | 'sfz';
Expression.dynamicAccents?: { at: EventRef; kind: DynamicAccent }[];
```

These are kept apart from `dynamics` because they behave differently: a
dynamic sets a level that lasts; these act on one note.

- `'sf'` and `'sfz'` (sforzando, sforzato) mean the same thing: that note is
  forced, then the level in force carries on unchanged.
- `'fp'` (fortepiano): that note is loud, and the level from the next note on
  is *p*, until the next dynamic. For "the level in force" (hairpin starts,
  the following notes) an `fp` counts as *p*.
- Drawn below the stave in the dynamics row, in Bravura's glyphs.
- Rule 10: `at` points at a note (not a rest, not a tie continuation); at
  most one dynamic accent per event; an event with a dynamic accent has no
  `dynamics` entry (they would share one place under the note).

### 2.4 Tempo changes: riten., allargando, più mosso, meno mosso

```ts
type GradualTempoKind = 'accel' | 'rit' | 'rall' | 'allargando';
type SuddenTempoKind = 'riten' | 'piu-mosso' | 'meno-mosso';
type TempoChange =
  | (EventSpan & { kind: GradualTempoKind; toBpm?: number })
  | { at: EventRef; kind: SuddenTempoKind; toBpm?: number }
  | { at: EventRef; kind: 'a-tempo' };
Expression.tempoChanges?: TempoChange[];
```

- `'allargando'` is gradual (broadening): over its span, like *rit.*
- `'riten'` (ritenuto, "held back"), `'piu-mosso'` and `'meno-mosso'` are
  sudden: the new tempo starts at the event's onset and holds until
  `a-tempo` or the next change.
- `a-tempo` returns to the tempo in force before the first change since the
  previous `a-tempo` (or the start), whether that change was gradual or
  sudden. Changes stack: *meno mosso* then *riten.* is slower still.
- Default targets (`toBpm` absent), relative to the tempo in force where the
  change starts: allargando ×0.7, riten ×0.8, più mosso ×1.2, meno mosso
  ×0.8 (section 8: tune by ear).
- Drawn above the stave as text at the event: *allarg.*, *riten.*, *più
  mosso*, *meno mosso* (Italian, `lang="it"`).
- Rule 5 extended: `toBpm` 20 to 240 for every kind; a sudden change may not
  sit inside a gradual span (`from` to `to` inclusive); an `a-tempo` must
  come after any earlier change (gradual and ended, or sudden).
- The narrowing pattern for code: `'from' in c` is a gradual change, else
  `c.at` is its event.

### 2.5 Octave sign: 8va

```ts
Expression.ottava?: (EventSpan & { kind: '8va' })[];
```

- Notes from `from` to `to` are stored and drawn at their **written** pitch
  and **sound** one octave higher. `expression.octaveShifts(passage)` gives
  1 for every event under the sign and 0 elsewhere.
- Why written, not sounding: the stave (the most complex consumer) then
  draws the data as it is, and every consumer that is not yet updated is at
  worst an octave low in sound, never a stave full of ledger lines. Audio
  (B4) is one place to apply the shift. A generator that asks "which note
  sounds highest" must apply it too.
- Only `'8va'` exists. *8vb* and *15ma* can be added as new kinds later.
- Rule 11: spans do not overlap each other; both ends are notes.

### 2.6 First- and second-time bars (volta brackets)

```ts
Expression.voltas?: { fromBar: number; toBar: number; endings: number[]; open?: boolean }[];
```

- One entry is one bracket over bars `fromBar` to `toBar` (zero-based,
  inclusive), labelled with its `endings` ("1." for `[1]`, "2." for `[2]`,
  "1, 2." for `[1, 2]`). `open: true` leaves off the closing hook, as is
  usual for the last ending.
- **Group.** Brackets where each starts on the bar after the previous one
  ends form one group: `|: A | B (1.) :| C (2.) |`.
- **Playing order** (B2, `performanceOrder`). The repeated section starts at
  the nearest `repeatStart` before the group (or bar 0). On pass *p*
  (counting from 1), on reaching the group play only the bracket whose
  `endings` contains *p*. If that bracket's last bar ends with
  `'repeat-end'`, go back to the section start for pass *p* + 1; otherwise
  carry on after the group. So the example plays A B A C.
- **After D.C. or D.S.** repeats are not taken again (the existing rule), and
  a volta group is passed through on its final pass: only the bracket with
  the highest ending number is played (owner question 4 in section 7).
- Rule 12: in a group the endings, read in bracket order, are 1, 2, ... N
  with each number once, ascending; every bracket but the last ends on a bar
  with `endBarline: 'repeat-end'`, and the last does not; brackets do not
  overlap and `fromBar <= toBar`; at least one bar of the section comes
  before the group.

### 2.7 Multi-bar rests

```ts
Expression.multiBarRests?: { bar: number; count: number }[];
```

- Bars `bar` to `bar + count - 1` stay in the data, each a whole-bar rest
  (`rhythm`'s whole-bar rest: a lone semibreve rest, a breve rest in 4/2).
  The stave draws them as one multi-bar rest with the number above.
- Timing, playback, performance order, bar numbers in feedback and the
  rhythm functions are unchanged: they see ordinary silent bars. The only
  consumer is the stave (B3) and its description.
- Rule 13: `count` is at least 2; every bar in the range exists and is a
  whole-bar rest; ranges do not overlap; no bar inside the range other than
  the first has `repeatStart`, a `marker` or the start of a volta bracket;
  no bar other than the last has an `endBarline` other than `'single'`; no
  `EventRef` of any expression field points into the range except at its
  first bar.

### 2.8 Tuplets

No data change. `Duration.tuplet` is unchanged. What changes is how groups
are found: by length, with `rhythm.tupletGroups(bar)` (section 3.1).

- Rule 14 (B2 adds it to the passage schema beside the existing "consecutive
  tuplet notes share one ratio"): every group `tupletGroups` returns is
  `complete`. An incomplete group in a lesson passage is an authoring error.

---

## 3. Engine functions

All implemented in this task, table-tested, and wired into the engine
objects. B1 and B2 own the files from now on and may refine them, keeping
the tests' behaviour unless the owner rules otherwise.

| Function | File | Tests |
| --- | --- | --- |
| `rhythm.tupletGroups(bar)` | `src/engine/rhythm/tuplets.ts` | `tuplets.test.ts` |
| `rhythm.beatInfo(time)`, `countLength(len, time)`, `describeBeat(time, t)` | `src/engine/rhythm/beat-info.ts` | `beat-info.test.ts` |
| `expression.semiStaccato(passage)` | `src/engine/expression/semi-staccato.ts` | `grades-2-3.test.ts` |
| `expression.octaveShifts(passage)` | `src/engine/expression/octave-shift.ts` | `grades-2-3.test.ts` |

**Why implemented rather than stubbed.** Each is under 80 lines, pure, and
fully specified here; a stub would leave B1, B2, B3 and B5 to agree on the
behaviour by themselves. Implementing them now means B3 can draw tuplet
brackets and B5 can write reasons the day they start.

### 3.1 `tupletGroups(bar): TupletGroup[]`

A run of consecutive events with the same ratio closes as soon as its
**written** length (dots counted, ratio not) equals `actual` × *u*, where *u*
is a plain note value (breve to demisemiquaver) **no shorter than the
shortest note value in the run**. The shortest completion wins.

| Bar | Groups |
| --- | --- |
| three triplet quavers | one, unit quaver, lasts a crotchet |
| six triplet quavers | two |
| triplet crotchet + quaver, then three triplet quavers | two (the case `tupletChunks` gets wrong today) |
| triplet quaver, quaver rest, quaver | one (rests count) |
| triplet crotchets ×3 (2/2) | one, unit crotchet, lasts a minim |
| two duplet quavers (2:3, 6/8) | one, lasts a dotted crotchet |
| `c c q3 q3` | one incomplete group (`complete: false`, no `unit`) |

- `length` of a complete group is `normal` × *u*; of an incomplete one, the
  real length of its events.
- **Grouping never changes timing.** Every tuplet event's length is its own;
  the groups only decide where brackets go and what is described.
- **Known limit.** A subdivided group (a triplet quaver split into two
  semiquavers: `q x x q`) closes early and comes back as two groups. No Grade 2
  or 3 rhythm needs it (owner ruling 15). If a later grade does, add an
  explicit group marker to `Duration.tuplet`, not a cleverer guess.
- The "unit no shorter than the shortest note" condition stops a single
  duplet or quadruplet quaver from counting as a group of semiquavers.

### 3.2 `beatInfo`, `countLength`, `describeBeat`

Owner ruling 7: compound time is counted "three quavers in each dotted
crotchet beat"; 2/2 in "minim beats".

| Time | `beat` | `division` (per beat) | `countUnit` |
| --- | --- | --- | --- |
| 2/4, 3/4, 4/4 | crotchet | quaver (2) | crotchet |
| 2/2, 3/2, 4/2 | minim | crotchet (2) | minim |
| 3/8 | quaver | semiquaver (2) | quaver |
| 6/8, 9/8, 12/8 | dotted crotchet | quaver (3) | quaver |

- `countLength(len, time)` is `len` in count units: a dotted crotchet in 6/8
  is 3, seven quavers in 6/8 are 7, a crotchet in 2/2 is ½, a breve in 4/2 is 4.
- `describeBeat(time, 'uk')`: "two dotted crotchet beats in a bar, with three
  quavers in each beat", "two minim beats in a bar", "three quaver beats in a
  bar", "three crotchet beats in a bar". US: "two dotted quarter note beats in
  a measure, with three eighth notes in each beat". Plain text, no glossary
  links (use it for screen readers and anywhere terminology is known).
- All three throw `TheoryError` on irregular metres.

### 3.3 `semiStaccato(passage)` and 3.4 `octaveShifts(passage)`

As section 2.2 and 2.5. Both return `[bar][event]` arrays shaped like the
passage; rests are false and 0.

---

## 4. Edits made outside A1's folders

The wider unions made six existing places fail to type-check. Each was given
the smallest guard that keeps its behaviour exactly as before for every
existing kind and skips the new kinds. Nothing can reach them yet (the Zod
schemas reject the new fields), and the owning build task replaces each guard
with the real behaviour.

| File | Guard | Replaced by |
| --- | --- | --- |
| `src/engine/expression/tempo.ts` (`tempoSpans`) | only accel, rit, rall become spans | B2 |
| `src/engine/expression/validate.ts` (rule 5) | only accel, rit, rall are checked | B2 |
| `src/components/stave/a11y/expression-text.ts` | only accel, rit, rall are described | B3 |
| `src/components/stave/edit/expression-refs.ts` | point changes keep their ref like `a-tempo` (correct for the new kinds already) | B3 (keep) |
| `src/components/stave/layout/expression-room.ts` | `'from' in c ? c.from : c.at` (correct already) | B3 (keep) |
| `src/components/stave/render/expression.ts` | new articulations and tempo kinds are skipped | B3 |

Also one line each in `src/engine/rhythm/index.ts` and
`src/engine/expression/index.ts` to wire the new functions in.

---

## 5. Build notes

Every task: commit as you finish each piece; never push; run lint,
typecheck, the full `npm test` and `npm run build`; report what was and was
not verified. Tests are table-driven and written by hand, not generated from
the code under test. A passage without the new fields must behave exactly as
before: keep a snapshot test of that for every function you change.

### B1 Rhythm engine (Sonnet; owns `src/engine/rhythm/**`)

Needs: A1, owner rulings 3 to 6 (made).

1. **Time symbol validation.** In `metre.ts` `validateTime`: `symbol`
   `'common'` needs 4/4, `'cut'` needs 2/2, any other value is unknown; each
   a `TheoryError` naming the problem. Tests for all three and for the
   symbol being ignored by `barLength`, `beatLength`, `metreName`,
   `beamGroups`, `groupingProblems`, `restsToFill`, `onsetTimes`.
2. **Ruling 3, beaming in minim beats.** `beamGroups` in 2/2, 3/2, 4/2: a
   minim beat that is all plain quavers stays one group of four (as now); a
   minim beat holding any semiquaver or shorter is beamed per crotchet
   (half-beat), so eight semiquavers are two groups of four. Tests: 8
   quavers in 2/2 (2 groups of 4), 8 semiquavers in one minim beat (2 of 4),
   16 semiquavers in 2/2 (4 of 4), quaver + 2 semiquavers + 2 quavers in one
   minim beat (`[q x x] [q q]`; see owner question 2), 3/2 and 4/2 likewise.
   Leave 2/4, 3/4, 4/4, 3/8 and compound time exactly as they are (snapshot).
3. **Ruling 4, rests in a dotted beat.** `groupingProblems` in compound
   time: a rest two divisions long (a crotchet rest in 6/8, 9/8, 12/8) that
   starts on the second division of a beat is a problem. Message: "This
   {rest} covers the last two {division}s of beat {n}. In compound time it
   may cover the first two, not the last two: write two {division} rests."
   (names from `restName`/`noteValueName` 'uk'; division from `beatInfo`).
   The existing compound rule that a silent beat may be "crotchet-sized then
   quaver-sized" stays. Tests: q + rc in one 6/8 beat (flagged), rc + q (ok),
   q + rq + rq (ok), the same in 9/8 and 12/8 and on beats 2 to 4.
4. **Ruling 5, dotted rests in simple time.** Any dotted rest in simple time
   is a problem, unless the bar is a whole-bar rest (already handled).
   Message: "Dotted rests are not used in simple time. Write this {rest} as
   a {plain rest} and a {plain rest}." where the pair is what `restsToFill`
   gives for that offset and length. Compound-time dotted rests are
   unaffected (a dotted crotchet rest is one beat of 6/8). Tests: dotted
   crotchet rest on beat 1 of 2/4 (flagged), dotted minim rest in 4/4 (flagged),
   dotted crotchet rest in 6/8 (ok), dotted minim rest filling half of 12/8 (ok).
5. **Ruling 6, one rest per beat in triple time.** Already implemented for
   3/2, 3/8 and 9/8 by the `triple` rule. Add tests: minim rest + minim
   rest in 3/2 (ok), one semibreve rest over beats 1 and 2 of 3/2 (flagged),
   crotchet rest over beats 1 and 2 of 3/8 (flagged), dotted minim rest over
   beats 1 and 2 of 9/8 (flagged, already tested in the plan's check).
6. **Tuplets in grouping.** `groupingProblems` skips rests inside a tuplet
   group (already, by `tuplet`); add tests that a triplet with a rest in it
   and a crotchet-and-quaver triplet give no problems in 2/4 and 2/2.
7. **Table tests for every Grade 2 and 3 time signature** (2/4, 3/4, 4/4,
   C, 2/2, ¢, 3/2, 4/2, 3/8, 6/8, 9/8, 12/8): `beatsPerBar`, `beatLength`,
   `metreName`, `beatInfo`, `restsToFill` for a gap on each beat and on each
   half bar, `beamGroups` for a bar of the shortest Grade 2/3 values.
8. Keep `tupletGroups` and the beat helpers as specified in section 3 (their
   tests stay green).

Edge cases: 4/2 whole-bar breve rest (unchanged); 3/8 with six semiquavers
stays one group (no ruling asks otherwise); a demisemiquaver beat in 2/2
(beam per crotchet, as rule 2).

### B2 Expression engine and passage schemas (Sonnet; owns `src/engine/expression/**`, `src/lesson/questions/face-view/face-schema.ts`, exhibit validation in `src/lesson/schema.ts`)

Needs: A1.

1. **Loudness** (`loudness.ts` `loudnessAt`): `marcato` +8 dB on that note;
   `sf`/`sfz` +8 dB above the level in force on that note only; accents do
   not stack (a note's extra is the largest of accent 5, marcato 8, sf/sfz
   8); `fp`: that note at the *f* level (+4 dB, whatever the level in force),
   then the level in force becomes *p* (-10 dB) from the next event until the
   next dynamic. Hairpins: an `fp` counts as *p* for the start level of a
   hairpin that begins after it, and as *f* when it is the "next dynamic"
   a hairpin heads for (a crescendo into an *fp* rises to its loud attack).
   Tie chains take the first note's extra, as accents do now.
2. **Length** (`length.ts` `soundingDetails`): staccatissimo 0.25 of the
   written length, with the staccato floor (`staccato: true`); semi-staccato
   (`semiStaccato`) 0.65, no overlap, no floor, and it **beats the slur**
   (today a slur turns staccato notes legato, which is wrong for
   semi-staccato). Precedence per tie chain: semi-staccato, then slurred,
   then staccatissimo, then staccato, then tenuto, then plain 0.85. Marcato
   has plain length (loudness only). Tests for every row and for the
   existing rows unchanged.
3. **Tempo map** (`tempo.ts`): `allargando` as a gradual span with default
   ×0.7; `riten` ×0.8, `piu-mosso` ×1.2, `meno-mosso` ×0.8 taking effect at
   the event's onset (a step, no ramp) and holding; `a-tempo` returns to the
   reference tempo whatever kind of change set it (section 2.4). Replace the
   A1 guard in `tempoSpans`. `words` table (`words.ts`): add "riten.",
   "riten", "ritenuto" (sudden riten), "allarg.", "allargando" (gradual, to
   the end of the next bar like "rit."), "più mosso", "piu mosso", "meno
   mosso" (sudden). "rit." stays ritardando (gradual). Tests: total seconds
   and `timeOf` for each kind at 60 and 120 bpm, stacking two sudden changes,
   `a-tempo` after each kind, a word and an explicit change at the same event
   (the explicit one wins, as today).
4. **Performance order** (`order.ts`): volta groups as section 2.6. Tests:
   `|: A | B(1.) :| C(2.) |` gives A B A C; three endings `[1, 2]` and `[3]`;
   a group inside a section that starts at a `repeatStart` in bar 2; D.C. al
   Fine after a volta group (second time through plays only the last
   bracket); a passage without voltas unchanged (snapshot of every existing
   order test).
5. **Validation** (`validate.ts`): rules 9 to 14 of section 2, plus rule 5
   extended, with messages in the existing style ("Bar 2, note 1: ...").
   Replace the A1 guard. Tests: one valid and at least one invalid case per
   rule.
6. **Schemas** (`face-schema.ts`): `timeSchema` gains `symbol` with the
   4/4 and 2/2 refinement; `articulationSchema` gains `staccatissimo` and
   `marcato`; `expressionSchema` gains `dynamicAccents`, `ottava`, `voltas`,
   `multiBarRests` and the new tempo kinds (a third union member
   `{ at, kind: riten | piu-mosso | meno-mosso, toBpm? }` and `allargando`
   in the span member); rule 14 (complete tuplet groups) in
   `passageShapeSchema`. `src/lesson/schema.ts` exhibit validation follows.
   (The tap-rhythm schema, which must also reject voltas and `ottava`, is
   B5's.) Test: every existing
   lesson file still validates (the content tests do this), and one fixture
   passage per new field validates.
7. Do not change `octaveShifts` or `semiStaccato` behaviour (section 3).

### B3 Stave (Sonnet; owns `src/components/stave/**`)

Needs: A1, A2 (`docs/question-payloads.md` 2.14), B1.

1. **Tuplet brackets** from `rhythm.tupletGroups(bar)`, replacing
   `notation/tuplets.ts` `tupletChunks`. A crotchet-and-quaver triplet gets
   one bracket over its two notes. Incomplete groups (never in valid
   passages) draw a bracket over what is there. Description: tuplet members
   already say ", in a triplet".
2. **C and ¢**: `notation/to-vexflow.ts` `timeSpec` returns `'C'` for
   `symbol: 'common'` and `'C|'` for `'cut'` (VexFlow `TimeSignature`
   supports both). Description as section 2.1.
3. **Articulations**: VexFlow codes are `'av'` (staccatissimo) and `'a^'`
   (marcato), from `tables.js` in VexFlow 5. (The plan's `a'` is not a
   VexFlow code.) Add them to `ARTICULATION_CODES` and remove the A1 guard.
   Check in Chrome at 390 px that the staccatissimo is the wedge that ABRSM
   prints and that both sit on the notehead side away from the stem.
   Description: "staccatissimo", "strong accent", and "semi-staccato" for a
   note `semiStaccato` marks (instead of "staccato"; the slur is still
   described).
4. **fp, sf, sfz** in the dynamics row, Bravura glyphs (SMuFL
   `dynamicFortePiano`, `dynamicSforzando1`, `dynamicSforzato`), class
   `mtn-dyn` with `data-kind`. Description: "fortepiano", "sforzando".
5. **Tempo text**: *allarg.*, *riten.*, *più mosso*, *meno mosso* above the
   stave at the event, as the existing tempo-change text; remove the A1 guard
   in `render/expression.ts` and `a11y/expression-text.ts`. Description:
   "broadening (allargando) from bar 2 to bar 3", "suddenly slower (ritenuto)
   at bar 4", "faster (più mosso) at bar 5", "slower (meno mosso) at bar 5".
6. **8va bracket**: VexFlow `TextBracket` ("8va" then a dashed line and a
   closing hook) above the notes from `from` to `to`, class `mtn-ottava`;
   notes drawn at their stored (written) pitch. Reserve top room like other
   above-stave marks. Description: "play an octave higher (8va) from bar 1,
   note 3 to bar 2, note 1".
7. **Volta brackets**: VexFlow `StaveVolta` on the staves of the bracket's
   bars (begin, mid, end, or begin-end for one bar; `open` uses the
   no-closing-hook type), text "1." / "2." / "1, 2.", class `mtn-volta`.
   Description: "first-time bar, bars 3 to 4" (US "first ending,
   measures 3 to 4").
8. **Multi-bar rests**: VexFlow `MultiMeasureRest` drawn once over the
   range's first bar, the following bars of the range not drawn (layout
   treats the range as one bar of width for a two-bar rest); class
   `mtn-multirest`. Hit-testing and marks on any bar of the range map to the
   first. Description: "rest for 4 bars, bars 3 to 6" (US "measures").
9. **Breve rest position** (plan 3.2): check visually that `restKey` puts
   the breve rest between the third and fourth lines, as printed; fix if not.
10. **Place-notes mode**: `edit.kind: 'place-notes'` exactly as
    `docs/question-payloads.md` 2.14, "Stave mode for B3".
11. **Dev harness and screenshots**: one page under `src/app/(dev)/` (the
    orchestrator adds the route) showing every new sign, a triplet bar with
    a crotchet-and-quaver triplet, C and ¢, an 8va passage, a volta group, a
    multi-bar rest, and each place-notes state (empty blanks, filled, a
    chord blank, marked). 390x844 and 1280x800, both themes, read every
    screenshot; `expectNotationDrawn`; axe at zero. Heights of passages
    without the new fields unchanged (`render/layout-baseline.test.ts`).

### B4 Audio (Sonnet; owns `src/audio/**`)

Needs: B2.

1. Before any change, snapshot the schedule (times, durations, velocities,
   pitches) of a table of existing passages: Grade 1 exhibits with and
   without expression. The snapshot must not change.
2. Velocities: take `loudnessAt` (now including marcato, sf, sfz, fp) as
   today. Lengths: `soundingDetails` as today (now including staccatissimo
   and semi-staccato).
3. Times: `tempoMap` / `performedEvents` as today (now including the new
   tempo kinds and volta order). Nothing new to compute here.
4. **8va**: transpose each note's pitches up `octaveShifts[bar][event]`
   octaves before scheduling (`pitch.transpose(p, {quality: 'perfect',
   number: 8}, 'up')`). Test: a passage with 8va over bar 2 schedules bar 2
   an octave higher and bar 1 unchanged.
5. **Volta**: `performedEvents` already follows `performanceOrder`; test
   that `onEvent` reports written positions through a first- and second-time
   bar (the cursor jumps from the end of bar 2 back to bar 1, then from bar 1
   to bar 3 in the example of section 2.6).
6. Multi-bar rests need nothing (they are silent bars).
7. Listen in Chrome to each new sign on the dev harness or an exhibit and
   say in the report whether each is clearly audible against its neighbour
   (section 8 lists the numbers to adjust).

### B5 Question platform (Sonnet; owns `src/lesson/questions/**` except `place-notes`)

Needs: B1, owner rulings 7, 15, 16, 19 (made).

1. **NOS** (`questions/note-on-stave/schema.ts`): identify positions -6 to
   14 (ruling 19: up to three ledger lines). `where()` in
   `questions/notation/reason-helpers.ts` gains: -5 / 13 "just below / above
   the second ledger line below / above the stave", -6 / 14 "on the third
   ledger line below / above the stave"; beyond that "far below / above the
   stave". Update `docs/question-payloads.md` 1.4 only if the orchestrator
   asks; otherwise list the new rows in the report.
2. **`beats()` per ruling 7** in `questions/notation/reason-helpers.ts` and
   `questions/tap-rhythm/reason.ts`: x/4 stays exactly as now ("2 beats",
   "1½ beats"). 2/2, 3/2, 4/2: "{n} minim beats" (`countLength`, minim
   linked: `[[minim|minim]] beats`). 3/8: "{n} quaver beats". Compound
   time: lengths in quavers by name, from `countLength` ("7
   `[[quaver|quavers]]`", "1 `[[quaver|quaver]]`"), and the pulse, where a
   template names it, as "dotted crotchet beats". Fractions as now (½, ¼,
   ¾), never decimals: a length that is not a whole number of quarters of
   the count unit (a demisemiquaver in 4/4 is ⅛ beat) is written in the
   smallest note value that divides it instead ("1 `[[demisemiquaver|
   demisemiquaver]]`"). Table tests for every Grade 2 and 3 time signature,
   and every existing reason test unchanged for x/4.
3. **TAP** (`questions/tap-rhythm/schema.ts`): accept tuplets when every
   tuplet group (`tupletGroups`) is a complete **quaver triplet** (3:2, unit
   quaver) in a crotchet beat, per ruling 15 (learners tap quaver triplets
   only); accept compound time end to end; keep rejecting demisemiquavers
   (ruling 16), fermatas, tempo changes, repeats, voltas and 8va. The pad
   already times tuplets from `onsetTimes`; add a test of a 2/4 bar of
   `q3 q3 q3 c` matched at 72 bpm, and a 6/8 bar at 60.
4. **Demisemiquaver lengths in words** wherever `beats()` is used (rule 2's
   fallback).
5. **Time-signature equality**: find every comparison of whole time objects
   in `src/lesson/questions/**` and compare `beats` and `beatUnit` only, so
   C equals 4/4 and ¢ equals 2/2 in marking.
6. All existing question tests green; add reason table tests for compound
   and minim-beat bars in `complete-bar`, `spot-mistake` and
   `place-bar-lines`.

### B6

Builds `place-notes` from `docs/question-payloads.md` 2.14, including
migration 0006 (section 6 below).

---

## 6. Database migrations

**Decided:** the `place-notes` enum addition is migration **0006**
(`supabase/migrations/0006_place_notes.sql`, task B6). The mastery tables
of `docs/mastery-and-retention.md` section 8.4 become **0007**. That
section's heading still says 0006 and needs correcting by whoever next owns
that document (A1 does not own it).

0006 has the shape of 0003, one statement:

```sql
alter type public.question_type add value if not exists 'place-notes';
```

Order: the owner applies 0006 first; only then is `'place-notes'` added to
`DB_QUESTION_TYPES` in `src/sync/wire.ts` (until then the app keeps those
attempts on the device, as with the four 0003 types). B6 also adds 0006 to
`src/db/test-harness.ts` (beside 0003) and extends the PGlite test in
`src/db/progress-sql.test.ts` that checks the app and the database list the
same types.

---

## 7. Musical questions for the owner

These are not ruled. Nothing in this task depends on the answer; the build
task named after each does.

1. **Semi-staccato: which printed form is taught?** The engine accepts both
   staccato dots under a slur and staccato with tenuto (section 2.2), and
   plays both the same. Should Grade 2 teach one, the other, or both? (B3,
   lesson `g2-terms-05`.)
2. **Mixed values in a minim beat (2/2).** Ruling 3 says semiquavers in 2/2
   are beamed in fours, one group per crotchet. When a minim beat mixes
   quavers and semiquavers (for example quaver, two semiquavers, two
   quavers), the build beams it per crotchet: `[q x x] [q q]`. Is that right,
   or should the two quavers of the second crotchet join the first group?
   (B1.)
3. **Unnecessary accidentals in place-notes.** If a learner writes a sharp
   that the key signature already gives (F♯ in G major with the key
   signature), is it right (the note sounds correct) or wrong? The design
   marks the sounding pitch, so it is right. (B6.)
4. **Volta brackets after D.C. or D.S.** The design plays only the last
   bracket when the music comes round again after D.C. or D.S. Confirm. (B2.)
5. **What "rit." means.** ABRSM lists *rit.* under both *ritardando* and
   *ritenuto*. The engine plays *rit.* as *ritardando* (gradual), as it does
   for Grade 1, and only *riten.* as sudden. Confirm. (B2.)
6. **Allargando and loudness.** *Allargando* is played as gradually slower
   only. Should it also get louder (broadening)? (B2.)

## 8. Numbers to tune by ear

Sound design, not music rulings. B2 uses these; B4 listens and reports.

| Sign | Setting |
| --- | --- |
| strong accent (marcato) | +8 dB on the note (accent is +5) |
| sf, sfz | +8 dB above the level in force, that note only |
| fp | the note at *f* (+4 dB), then *p* (-10 dB) |
| staccatissimo | 25% of written length, at least 0.06 s |
| semi-staccato | 65% of written length (plain 85%, staccato 40%) |
| allargando | to ×0.7 of the tempo, gradually |
| riten. | ×0.8 at once |
| più mosso / meno mosso | ×1.2 / ×0.8 at once |
