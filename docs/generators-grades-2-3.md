# Generators for Grades 2 and 3

Status: task A3 of `docs/grades-2-3-plan.md` (written 8 December 2026 by
Claude Opus 5.5 on branch `claude/p2-gen-specs`). It extends
`docs/generators-grade-1.md` (read its section 0 first: every convention
there still holds unless this document says otherwise) and builds on
`docs/grades-2-3-platform.md` (engine contracts, `beatInfo`, `countLength`,
`tupletGroups`) and `docs/question-payloads.md` 2.14 (`place-notes`). The
owner's rulings of 7 December 2026 at the end of `docs/grades-2-3-plan.md`
override the plan's earlier recommendations, and this document follows the
rulings.

**Engine-checked.** Every musical example in this document (spellings, key
signatures, scales, triads, intervals, stave positions, lengths and beat
counts) was produced by running `src/engine` on 8 December 2026 with a
throwaway script, not typed from memory. Section 9 lists what was run.

Contents: Author's quick reference · 0 Conventions added for Grades 2 and 3 ·
1 Skill coverage · 2 Keys generators (task C3) · 3 Rhythm generators: bars
(C1a) · 4 Rhythm generators: values and grouping (C1b) · 5 Pitch generators
(C2) · 6 Interval, triad and scale-writing generators (C4) · 7 Tests ·
8 Open musical questions · 9 What was engine-checked

## Author's quick reference

Same shape as the table in `docs/generators-grade-1.md`: each row is a
`generator` object for a lesson question with `"source": "generated"`.
Rows for extended generators list the generator's **full** skill list (old and
new), because the coverage map will.

**Planned rows.** A row whose last cell starts with `(planned, <task>)` is a
generator or a param that does not exist yet. The builder of that task
removes the marker when the generator accepts the example. The doc-examples
test does not read this file today (`shared/quick-reference.ts` reads only
`docs/generators-grade-1.md`); task C5 extends it to read this file too and
must skip rows still marked planned, so unbuilt rows can never break it.

| Generator | Question type | Skills | Example `generator` | The learner sees |
| --- | --- | --- | --- | --- |
| `key-facts` | `multiple-choice` | `scales-keys.major.c`, `scales-keys.major.g`, `scales-keys.major.d`, `scales-keys.major.f`, `scales-keys.major.a`, `scales-keys.major.b-flat`, `scales-keys.major.e-flat`, `scales-keys.major.e`, `scales-keys.major.a-flat`, `scales-keys.signature.read`, `scales-keys.signature.read-minor`, `scales-keys.minor.relative`, `scales-keys.key.identify`, `scales-keys.degrees.number`, `scales-keys.degrees.minor`, `harmony.tonic-triad.identify`, `harmony.tonic-triad.minor` | `{"id":"key-facts","params":{"ask":"name-key","keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"E","accidental":0},"mode":"minor"},{"tonic":{"letter":"D","accidental":0},"mode":"minor"}]}}` | (planned, C3) A key signature; which minor key. |
|  |  |  | `{"id":"key-facts","params":{"ask":"accidentals","keys":["A",{"tonic":{"letter":"B","accidental":-1},"mode":"major"},{"tonic":{"letter":"E","accidental":-1},"mode":"major"},"D"]}}` | (planned, C3) Which notes are sharp or flat in A, B♭, E♭ or D major. |
|  |  |  | `{"id":"key-facts","params":{"ask":"relative","keys":["C","G","D","F","A"]}}` | (planned, C3) Name the relative minor of a major key. |
|  |  |  | `{"id":"key-facts","params":{"ask":"relative","keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"E","accidental":0},"mode":"minor"},{"tonic":{"letter":"D","accidental":0},"mode":"minor"}]}}` | (planned, C3) Name the relative major of a minor key. |
|  |  |  | `{"id":"key-facts","params":{"ask":"melody-key","keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},"C",{"tonic":{"letter":"E","accidental":0},"mode":"minor"},"G"]}}` | (planned, C3) A short melody with its key signature; major or relative minor. |
|  |  |  | `{"id":"key-facts","params":{"ask":"is-tonic-triad","keys":[{"tonic":{"letter":"D","accidental":0},"mode":"minor"},"F","A"]}}` | (planned, C3) A written triad; is it the tonic triad of the named key (yes or no). |
|  |  |  | `{"id":"key-facts","params":{"ask":"from-triad","keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"E","accidental":0},"mode":"minor"},"C","G"]}}` | (planned, C3) A written major or minor tonic triad; which key. |
|  |  |  | `{"id":"key-facts","params":{"ask":"degree-note","keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"D","accidental":0},"mode":"minor"}],"forms":["harmonic","natural"]}}` | (planned, C3) Which note is note n of a named minor scale. |
|  |  |  | `{"id":"key-facts","params":{"ask":"note-degree","keys":[{"tonic":{"letter":"E","accidental":0},"mode":"minor"}]}}` | (planned, C3) Which number a named note is in a minor key. |
| `spot-scale-note` | `spot-mistake` | `scales-keys.major.c`, `scales-keys.major.g`, `scales-keys.major.d`, `scales-keys.major.f`, `scales-keys.major.a`, `scales-keys.major.b-flat`, `scales-keys.major.e-flat`, `scales-keys.major.e`, `scales-keys.major.a-flat`, `scales-keys.signature.read`, `scales-keys.minor.harmonic`, `scales-keys.minor.melodic` | `{"id":"spot-scale-note","params":{"keys":[{"tonic":{"letter":"B","accidental":-1},"mode":"major"},{"tonic":{"letter":"E","accidental":-1},"mode":"major"}]}}` | (planned, C3) A B♭ or E♭ major scale with one wrong note. |
|  |  |  | `{"id":"spot-scale-note","params":{"keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"E","accidental":0},"mode":"minor"},{"tonic":{"letter":"D","accidental":0},"mode":"minor"}],"faults":["missing-sign"]}}` | (planned, C3) A harmonic minor scale whose raised 7th (or a key-signature note) has lost its sign. |
|  |  |  | `{"id":"spot-scale-note","params":{"keys":["D","A",{"tonic":{"letter":"E","accidental":-1},"mode":"major"}],"signature":"accidentals","direction":"down"}}` | (planned, C3) A scale going down, written with accidentals and no key signature, one wrong note. |
|  |  |  | `{"id":"spot-scale-note","params":{"keys":[{"tonic":{"letter":"G","accidental":0},"mode":"minor"},{"tonic":{"letter":"C","accidental":0},"mode":"minor"}],"forms":["melodic"],"direction":"either","faults":["missing-sign","extra-sign"]}}` | (planned, C3) A melodic minor scale, up or down, with one note in the wrong form. |
| `spot-scale-note` | `find-in-passage` | (same skills as above) | `{"id":"spot-scale-note","params":{"keys":[{"tonic":{"letter":"C","accidental":1},"mode":"minor"},{"tonic":{"letter":"F","accidental":1},"mode":"minor"}],"wrongNotes":2}}` | (planned, C3) A harmonic minor scale with two wrong notes; tap both. |
| `play-scale-or-triad` | `play-keyboard` | `scales-keys.major.c`, `scales-keys.major.g`, `scales-keys.major.d`, `scales-keys.major.f`, `scales-keys.major.a`, `scales-keys.major.b-flat`, `scales-keys.major.e-flat`, `scales-keys.major.e`, `scales-keys.major.a-flat`, `scales-keys.minor.harmonic`, `scales-keys.minor.melodic`, `scales-keys.degrees.number`, `scales-keys.degrees.minor`, `harmony.tonic-triad.build`, `harmony.tonic-triad.minor` | `{"id":"play-scale-or-triad","params":{"ask":"scale","keys":[{"tonic":{"letter":"B","accidental":-1},"mode":"major"},{"tonic":{"letter":"E","accidental":-1},"mode":"major"}]}}` | (planned, C3) Play B♭ or E♭ major going up. |
|  |  |  | `{"id":"play-scale-or-triad","params":{"ask":"scale","keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"E","accidental":0},"mode":"minor"},{"tonic":{"letter":"D","accidental":0},"mode":"minor"}]}}` | (planned, C3) Play a harmonic minor scale going up. |
|  |  |  | `{"id":"play-scale-or-triad","params":{"ask":"scale","keys":[{"tonic":{"letter":"G","accidental":0},"mode":"minor"},{"tonic":{"letter":"F","accidental":1},"mode":"minor"}],"forms":["melodic"],"direction":"down"}}` | (planned, C3) Play a melodic minor scale going down. |
|  |  |  | `{"id":"play-scale-or-triad","params":{"ask":"triad","keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"B","accidental":-1},"mode":"major"},{"tonic":{"letter":"C","accidental":1},"mode":"minor"}]}}` | (planned, C3) Play the tonic triad of a major or minor key. |
|  |  |  | `{"id":"play-scale-or-triad","params":{"ask":"degree","keys":[{"tonic":{"letter":"D","accidental":0},"mode":"minor"}],"degrees":[3,6,7]}}` | (planned, C3) Play one numbered note of D minor in a named form. |
| `tone-or-semitone` | `multiple-choice` | `pitch.steps.semitone`, `pitch.steps.tone`, `scales-keys.major.pattern`, `scales-keys.minor.harmonic` | `{"id":"tone-or-semitone","params":{"source":"minor-scale","keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"E","accidental":0},"mode":"minor"},{"tonic":{"letter":"D","accidental":0},"mode":"minor"}]}}` | (planned, C3) Two neighbouring notes of a harmonic minor scale; a tone, a semitone or three semitones. |
|  |  |  | `{"id":"tone-or-semitone","params":{"source":"major-scale","keys":[{"tonic":{"letter":"B","accidental":-1},"mode":"major"},{"tonic":{"letter":"E","accidental":-1},"mode":"major"},"A"]}}` | (planned, C3) Two neighbouring notes of B♭, E♭ or A major; tone or semitone. |
| `needs-accidental` | `find-in-passage` | `scales-keys.accidentals.needed` | `{"id":"needs-accidental","params":{"keys":["D","A",{"tonic":{"letter":"B","accidental":-1},"mode":"major"}]}}` | (planned, C3) A melody in a named key with no key signature; tap the notes that need a sharp or flat. |
|  |  |  | `{"id":"needs-accidental","params":{"keys":[{"tonic":{"letter":"G","accidental":0},"mode":"minor"},{"tonic":{"letter":"B","accidental":0},"mode":"minor"}],"select":"bar"}}` | (planned, C3) A minor-key melody with no key signature; tap the bars that need no sharps or flats. |
| `major-or-minor-by-ear` | `by-ear` | `intervals.quality.hear`, `intervals.quality.perfect`, `harmony.tonic-triad.minor`, `scales-keys.key.identify` | `{"id":"major-or-minor-by-ear","params":{"ask":"scale"}}` | (planned, C3) One scale; major or minor. |
|  |  |  | `{"id":"major-or-minor-by-ear","params":{"ask":"triad"}}` | (planned, C3) One triad, broken then together; major or minor. |
|  |  |  | `{"id":"major-or-minor-by-ear","params":{"ask":"melody"}}` | (planned, C3) A short tune; major or minor. |
|  |  |  | `{"id":"major-or-minor-by-ear","params":{"ask":"interval","numbers":[3,6]}}` | (planned, C3) Two notes; a major or a minor 3rd or 6th. |
|  |  |  | `{"id":"major-or-minor-by-ear","params":{"ask":"perfect"}}` | (planned, C3) Two notes; a perfect 4th, 5th or octave. |

<!-- quick-reference: rows for C1a, C1b, C2 and C4 are added below this line in later commits -->

## 0. Conventions added for Grades 2 and 3

### 0.1 Old params draw exactly as before

Grade 1 lessons and the Grade 1 mock depend on today's draws. Every
extension in this document obeys four rules, and each builder adds a test
that pins them (section 7):

1. **New behaviour comes only from a new param, a new param value or a new
   `ask`.** No default changes. Every default in `docs/generators-grade-1.md`
   stays as it is.
2. **No new `rng` call on an old path.** A new call happens only when a new
   param or value is in use (for example a form is drawn only when the drawn
   key is minor, which an old letter list can never give). Remember that
   `rng.pick` of a one-item list still uses one draw (`int(0, 0)` calls
   `next()`), and `rng.shuffle` of n items uses n − 1 draws: a list that
   changes length on an old path changes everything after it.
3. **Same output for old params.** Not only the draws: prompts, reasons,
   octaves, keyboard ranges and option order for old params stay byte for
   byte the same. Where this document gives a new rule (for example the bass
   octave of a scale), it applies only to the new param forms and says so.
4. **The pin test.** Before changing a generator, the builder records the
   full output of every Grade 1 quick-reference example and every generated
   question in `content/lessons/1/**` and `content/mocks/grade-1.json` for
   seeds 0 to 49, both terminologies, as a JSON snapshot. After the change
   the snapshot must match exactly. Keep the snapshot test in the generator's
   folder.

### 0.2 Keys as objects (shared, task C3)

Every generator that took `keys: Letter[]` now takes `keys: KeySpec[]`:

```ts
// shared/params.ts
import type { Key, Letter } from '@/engine/types';
/** A letter means that major key, exactly as before. An object is any key. */
export type KeySpec = Letter | Key;
export type MinorForm = 'natural' | 'harmonic' | 'melodic';

export const keySpecSchema = z.union([letterSchema, keySchema]); // keySchema from face-view/face-schema.ts
export const keyListSchema = z.array(keySpecSchema).min(1).max(18);
export const minorFormsSchema = z.array(z.enum(['natural', 'harmonic', 'melodic'])).min(1).max(3);

// shared/pitch-utils.ts
export const toKey = (spec: KeySpec): Key => (typeof spec === 'string' ? majorKey(spec) : spec);
```

- **Drawing.** Generators draw the *spec* with `rng.pick(keys)` and then call
  `toKey`, so an old letter list gives the same index and the same key as
  today. Code never sorts, filters or de-duplicates `keys` before the pick.
- **Validation** (one shared `checkKeys(keys, ctx)`): no repeats, compared by
  `pitch.keyName(toKey(spec))`, so `"A"` and
  `{"tonic":{"letter":"A","accidental":0},"mode":"major"}` count as the same
  key; every key **object** has a key signature of at most four sharps or
  flats (`Math.abs(pitch.keySignature(key)) <= 4`, the Grades 2 and 3 limit:
  this keeps every scale note, raised 6ths and 7ths included, within one
  sharp or flat, so nothing needs a double sharp). Letters are accepted as
  today (any of the seven), so an existing list such as `["B"]` still parses.
  The cap can be raised by a later grade.
- **Grade lists** (constants in `shared/params.ts`, for tests and authors;
  never used as defaults):

  | Constant | Keys (engine-checked signatures) |
  | --- | --- |
  | `GRADE_2_MAJOR` | C (0), G (1), D (2), F (−1), A (3), B♭ (−2), E♭ (−3) |
  | `GRADE_2_MINOR` | A (0), E (1), D (−1) |
  | `GRADE_3_MAJOR` | `GRADE_2_MAJOR` plus E (4), A♭ (−4) |
  | `GRADE_3_MINOR` | `GRADE_2_MINOR` plus B (2), F♯ (3), C♯ (4), G (−2), C (−3), F (−4) |

- **Minor forms.** A minor key is used in one of three forms, with the
  engine's scale types: `natural` → `'natural-minor'`, `harmonic` →
  `'harmonic-minor'`, `melodic` → `'melodic-minor'` (up: raised 6th and 7th;
  down: the natural minor, which the engine does when `direction` is
  `'descending'`). Owner ruling 8: the natural minor **is** taught. Where a
  generator takes `forms`, the default is `["harmonic"]`.
- **Helpers** (`shared/pitch-utils.ts`):

  | Helper | Returns |
  | --- | --- |
  | `scaleType(key, form)` | `'major'` for a major key; the form's scale type for a minor key |
  | `keyLabel(key, form?)` | `pitch.keyName(key)` ("B♭ major", "F♯ minor"); with a form, "F♯ harmonic minor", "F♯ natural minor", "F♯ melodic minor" |
  | `formLink(form)` | `[[harmonic-minor-scale|harmonic minor]]`, `[[natural-minor-scale|natural minor]]`, `[[melodic-minor-scale|melodic minor]]` (Grade 2 and 3 glossary ids, checked to exist) |
  | `degreeIn(key, form, n)` | note n (1 to 8) of `pitch.scale(key.tonic, scaleType(key, form), 4)`, as a pitch class. (`pitch.degree` always uses the harmonic form in minor, so generators that need a named form use this.) |
  | `tonicOctave(key, clef)` | the octave that puts the tonic at stave position −2 to 4 in that clef (treble: always 4; bass: E2 to D3 for tonics E to D, so octave 2 for E, F, G, A, B and octave 3 for C, D, with their sharps and flats). Engine-checked positions: bass E2 −2, F2 −1, G2 0, B2 2, C3 3, D3 4 |
  | `whiteBelow(p)`, `whiteAbove(p)` | the white key at or just below / above a pitch: a natural is itself; a sharp's is its own letter below (F♯4 → F4) and the next letter above (F♯5 → G5); a flat's is the letter below (B♭4 → A4) and its own letter above (B♭5 → B5) |

- **Prompts with a minor key** name the key with `keyName` ("A minor"), and
  with `keyLabel` plus `formLink` where the form matters ("In A
  `[[harmonic-minor-scale|harmonic minor]]` ..."). The word "minor" alone
  needs no link.

### 0.3 Terms and links added

| Term in generated text | Written as | US learners see |
| --- | --- | --- |
| relative minor / major | `[[relative-minor|relative minor]]`, `[[relative-major|relative major]]` | the same |
| harmonic / natural / melodic minor | `formLink` above | the same |
| three semitones (ruling 9) | `three [[semitone|semitones]]` | three half steps (by the link swap) |
| minor triad, major triad | `[[minor-triad|minor triad]]`, `[[major-triad|major triad]]` | the same |
| major, minor, perfect (interval) | `[[major-interval|major]] 3rd`, `[[minor-interval|minor]] 6th`, `[[perfect-interval|perfect]] 5th` | the same |
| octave (8th) | `[[8th|octave]]` | the same |
| minim beats, quaver beats, dotted crotchet beats | from `rhythm.describeBeat` or the B5 `beats()` helper (section 3.0) | half note beats, eighth note beats, dotted quarter note beats |
| breve, breve rest, demisemiquaver | note links as Grade 1 (`[[breve|breve]]`, `[[breve-rest|breve rest]]`, `[[demisemiquaver|demisemiquaver]]`) | double whole note, double whole rest, thirty-second note |
| triplet | `[[triplet|triplet]]` | the same |
| transpose | `[[transpose|transpose]]` | the same |

Never write "the harmonic minor's tone and a half": ruling 9 replaced that
wording with "three semitones". "Augmented 2nd" is never used at these
grades.

### 0.4 Reasons and options

Unchanged from the Grade 1 doc: wrong options in a fixed priority order, the
first `options − 1` that are valid and distinct are used (no draw), and one
`rng.shuffle` of all options is the last call. **Exceptions** (fixed option
order, no final shuffle, as `contrast-by-ear` does): yes/no questions, and
by-ear questions whose options are a fixed set ("Major", "Minor"). Each says
so in its spec.

## 1. Skill coverage

(Filled in with section 6; see the per-generator "Serves" lines meanwhile.)

## 2. Keys generators (task C3)

C3 owns `shared/params.ts`, `shared/pitch-utils.ts` and the folders
`key-facts`, `spot-scale-note`, `play-scale-or-triad`, `tone-or-semitone`,
and creates `needs-accidental` and `major-or-minor-by-ear`. It needs no
platform task: every type it uses exists today. (`scale-complete`, which
needs `place-notes`, is in section 6 with task C4.)

### 2.1 `key-facts` (extended)

Serves, adding to Grade 1: `scales-keys.major.a|b-flat|e-flat|e|a-flat`,
`scales-keys.signature.read-minor`, `scales-keys.minor.relative`,
`scales-keys.key.identify`, `scales-keys.degrees.minor`,
`harmony.tonic-triad.minor`.

```ts
interface KeyFactsParams {
  ask: 'name-key' | 'accidentals' | 'from-triad' | 'degree-note' | 'note-degree'
     | 'relative' | 'melody-key' | 'is-tonic-triad';            // three new asks
  keys?: KeySpec[];                       // default C, G, D, F (letters, as today)
  clef?: 'treble' | 'bass';               // default 'treble'
  options?: number;                       // 2 to 4; defaults below
  /** New. Minor form for degree-note and note-degree when the drawn key is minor. Default ['harmonic']. */
  forms?: MinorForm[];
  /** New. is-tonic-triad only: the kinds of wrong triad. Default all four. */
  triadFaults?: ('mode' | 'relative' | 'dominant' | 'wrong-note')[];
}
```

Validation, added: `forms` and `triadFaults` without repeats. `relative`,
`melody-key`, `is-tonic-triad` need one key or more; `options` for
`relative` and `melody-key` is 2 to 4 (default 3 and 2), and is not allowed
for `is-tonic-triad` (always two options). For `name-key` and
`accidentals`, when `keys` holds any minor key: each mode that occurs in
`keys` occurs at least twice, and `options` (default
`min(4, size of the smallest mode group)`) is at most the size of the
smallest group.

**Rng calls.** (1) `spec = rng.pick(keys)`, `key = toKey(spec)`. Then:

| ask | Further calls, in order |
| --- | --- |
| `name-key`, `accidentals`, `from-triad` | (2) `rng.shuffle(others)`, first `options − 1` are the wrong keys; (3) final shuffle. **`others`** is `keys` without the drawn spec, in list order, mapped by `toKey`; for `name-key` and `accidentals` only, it is then filtered to keys of the drawn key's mode. For an all-major list the filter removes nothing, so the draws are exactly today's. |
| `degree-note`, `note-degree` | (2) `n = rng.pick([2, 3, 4, 5, 6, 7])`; (3) **only when the key is minor**: `form = rng.pick(forms)`; (4) final shuffle |
| `relative` | (2) final shuffle |
| `melody-key` | (2) `contour = rng.pick(CONTOURS)` (2.1.3); (3) final shuffle |
| `is-tonic-triad` | (2) `isTonic = rng.pick([true, false])`; (3) **only when false**: `fault = rng.pick(triadFaults that apply)`; no final shuffle (options are always "Yes", then "No") |

All facts come from `pitch.keySignature`, `pitch.signatureAccidentals`,
`pitch.keyName`, `pitch.relativeKey`, `pitch.keyFromSignature`,
`pitch.triadPitches`, `pitch.triadOnDegree`, `pitch.scale`, `pitch.transpose`.

#### 2.1.1 The Grade 1 asks with minor keys and key objects

Output for an all-letter list is unchanged in every ask. With key objects:

| ask | What changes |
| --- | --- |
| `name-key` | Exhibit as today (`silentBar(clef, key)`). When `keys` holds any minor key, the prompt is `Which {major\|minor} key has this {key-signature}?` (the drawn key's mode); otherwise exactly today's prompt. The "It has no sharps or flats." sentence is added for any key with an empty signature (C major, A minor). Options are the drawn key and others of the **same mode**, so a key and its relative never appear together. Reason as today: `{K} has {desc K}. This signature has {desc}, so the key is {key}.` |
| `accidentals` | For a minor key the prompt is `Which sharps or flats are in the {key-signature} of {key}?` (the plain "which notes are sharp" would be wrong: E harmonic minor also has D♯). For a major key, today's prompt. Options are signature names of same-mode keys; reason as today. |
| `from-triad` | The triad is `pitch.triadPitches({ root: key.tonic, quality: key.mode, inversion: 0 }, clef === 'treble' ? 4 : 3)` (quality `'minor'` for a minor key), drawn with no key signature (C major) as today, so its sharps and flats show. Other keys may be of either mode (every tonic triad differs). Reasons as today, with `triadNotes(k)` also using the mode's quality. Example, engine: C♯ minor is C♯4 E4 G♯4; E major is E4 G♯4 B4. |
| `degree-note` | Prompt for a minor key: `In {tonic} {formLink} minor, which note is note {n} of the scale?`, and for `melodic` `... minor going up, ...` (for example "In A harmonic minor, which note is note 7 of the scale?"). Notes come from `degreeIn(key, form, k)`. Wrong options for a minor key, in order: **(a)** for n = 6 or 7, the same degree in each other form, in the order natural, harmonic, melodic (skipping the drawn form and equal spellings); then **(b)** today's list: degree n − 1, n + 1, the sign-dropped note, n − 2, n + 2, n − 3, n + 3. The sign-dropped note is offered only when the right note's sign comes from the key signature (for a raised 6th or 7th it would duplicate (a)). For a major key exactly today's order. |
| `note-degree` | Prompt for a minor key: `In {key}, which number is the note {X}?` with `X = degreeIn(key, form, n)` (no form named: ruling 10, either form is accepted when naming the degree, and the number is the same). Options as today. In reasons, note 6 or 7 of a minor key is written as both forms: `Note 7 is G or G♯.` (natural, then raised). |

Reasons for minor `degree-note` (major unchanged):

| Wrong option | Reason |
| --- | --- |
| the same degree, another form (G for note 7 of A harmonic minor) | `{X} is note {n} of {tonic} {that form} minor. {tonic} {drawn form} minor has {right} as note {n}.` Example: "G is note 7 of A natural minor. A harmonic minor has G♯ as note 7." |
| another degree | `{X} is note {k} of {label}, not note {n}.` (as today, with the label) |
| sign dropped (F for note 2 of E minor) | `{X} is not in {key}: the key signature makes it {Y}.` (as today) |

Engine check, the three forms: A minor natural A B C D E F G, harmonic A B C
D E F G♯, melodic up A B C D E F♯ G♯; D minor harmonic D E F G A B♭ C♯,
melodic up D E F G A B C♯; F minor harmonic F G A♭ B♭ C D♭ E, melodic up F G
A♭ B♭ C D E.

#### 2.1.2 `relative`

Prompt: `What is the {relative-minor link} of {key}?` for a major key, `What
is the {relative-major link} of {key}?` for a minor key. Correct:
`pitch.keyName(pitch.relativeKey(key))`. Text faces.

Wrong options, in order (each kept only when it is one of `pitch.allKeys()`,
differs from the right key and from those already taken):

| # | For a major key K (answer: its relative minor) | For a minor key k (answer: its relative major) |
| --- | --- | --- |
| 1 | the **parallel** minor: K's tonic, minor | the parallel major: k's tonic, major |
| 2 | the minor key a minor 3rd **above** K's tonic (counted the wrong way) | the major key a minor 3rd **below** k's tonic (the wrong way) |
| 3 | `keyFromSignature(sig + 1, 'minor')` | `keyFromSignature(sig + 1, 'major')` |
| 4 | `keyFromSignature(sig − 1, 'minor')` | `keyFromSignature(sig − 1, 'major')` |

Engine-checked lists (right; wrong in order): C major → A minor; C minor,
E♭ minor, E minor, D minor. A major → F♯ minor; A minor, C minor, C♯ minor,
B minor. B♭ major → G minor; B♭ minor, D minor, C minor (a minor 3rd above
B♭ is D♭, and D♭ minor is not a key, so it is skipped). A minor → C major;
A major, F♯ major, G major, F major. C♯ minor → E major; C♯ major, B major,
A major (A♯ major is skipped). Every Grade 2 and 3 key has at least three
wrong options, so `options: 4` always fills.

Reasons (`{R}` the right key, `{O}` the chosen one, `desc` as Grade 1):

| Wrong option | Reason |
| --- | --- |
| #1 parallel | `{O} starts on the same note but has {desc O}. The relative {minor\|major} shares the key signature of {key}: it is {R}.` |
| any other | `{O} has {desc O}, but {key} has {desc key}. Its relative {minor\|major} shares that key signature: {R}.` |

The relative minor of a major key starts on its 6th note; the relative major
of a minor key starts on its 3rd note. A builder may add `{R} starts on note
6 of {key}.` (major) or `on note 3` (minor) when the reason stays within 40
words.

#### 2.1.3 `melody-key`

A two-bar 4/4 melody in the drawn key, **with** its key signature, in `clef`.
The learner chooses between the key and its relative (Grade 2 lesson
`g2-scales-keys-07`, Grade 3 `g3-scales-keys-07`, and the music-in-context
lessons). Text faces.

**Melody.** Rhythm fixed: bar 1 four crotchets, bar 2 two crotchets and a
minim (7 notes). Pitches from one of four contours, each a list of scale
steps above the tonic (0 the tonic, −1 the 7th note below it, 7 the octave):

```ts
const CONTOURS = [
  [0, 2, 4, 2, 1, -1, 0],
  [4, 3, 2, 0, 1, -1, 0],
  [0, 1, 2, 3, 4, 6, 7],
  [7, 4, 2, 0, 1, -1, 0],
];
```

Step `s` is note `s mod 7` of `pitch.scale(key.tonic, type, tonicOctave(key,
clef) + floor(s / 7))`, with `type` `'major'` for a major key and
`'harmonic-minor'` for a minor key. Every contour starts or ends on the
tonic, avoids the 6th note (so the harmonic minor's three-semitone step never
appears in a tune) and has the 7th note leading to the tonic, so a minor
melody always shows its raised 7th as an accidental. These four shapes are
original and simple; the owner may replace them (section 8).

Engine check: A minor, contour 1, treble: A4 C5 E5 C5 B4 G♯4 A4. G minor:
G4 B♭4 D5 B♭4 A4 F♯4 G4. C major: C4 E4 G4 E4 D4 B3 C4. Over every Grade 2
and 3 key, every contour and both clefs, the notes stay within stave
positions −3 to 11, so never beyond two ledger lines.

**Options.** Correct: `keyName(key)`. Wrong, in order: (1) the relative key;
(2) the parallel key (same tonic, other mode); (3)
`keyFromSignature(sig + 1, key.mode)`. Default `options: 2` (key and its
relative, as the lesson needs).

Prompt: `Which key is this melody in?`

| Wrong option | Reason |
| --- | --- |
| relative major, melody minor | `The {L} is the raised 7th note of {key}, and the melody ends on {tonic}. Both point to {key}, not {O}.` ({L} is the raised 7th, for example G♯) |
| relative minor, melody major | `The melody ends on {tonic} and has no {L}, the raised 7th of {O}. It is in {key}.` |
| parallel or other | `{O} has {desc O}, but this {key-signature} has {desc}.` |

Every contour ends on the tonic (step 0, or 7 for contour 3), so "ends on
{tonic}" is always true.

#### 2.1.4 `is-tonic-triad`

Exhibit: one semibreve chord, no key signature (C major), `clef`, bass note
in octave 4 (treble) or 3 (bass) as `from-triad`. Options: text `Yes` and
`No`, in that order, correct by `isTonic`.

When `isTonic` is false the chord is the fault (call 3), from those in
`triadFaults` that give a chord different from the tonic triad:

| Fault | The chord shown | Example, engine (C major / D minor) |
| --- | --- | --- |
| `mode` | the other-quality triad on the same root | C E♭ G / D F♯ A |
| `relative` | the tonic triad of `relativeKey(key)`, root in the same octave | A C E / F A C |
| `dominant` | `pitch.triadOnDegree(key, 5)` (in minor the engine makes it major, from the raised 7th) | G B D / A C♯ E |
| `wrong-note` | the tonic triad with its 5th replaced by note 6 of the key (harmonic form in minor) | C E A / D F B♭ |

Prompt: `Is this the tonic {triad} of {key}?`

| Chosen | Reason |
| --- | --- |
| Yes, fault `mode` or `relative` | `The tonic {triad} of {key} is {right notes}. These notes are {shown}, the tonic {triad} of {other key}.` |
| Yes, fault `dominant` | `The tonic {triad} of {key} is {right notes}. These notes are {shown}, built on note 5 of {key}, not note 1.` |
| Yes, fault `wrong-note` | `The tonic {triad} of {key} is {right notes}. This chord has {X} instead of {Y}.` |
| No, it is the tonic triad | `These notes, {notes}, are notes 1, 3 and 5 of {key}, so this is its tonic {triad}.` |

Notes are listed with `joinNames` of `displayPitchClass` ("C♯, E and G♯").

### 2.2 `spot-scale-note` (extended)

Serves, adding: `scales-keys.major.a|b-flat|e-flat|e|a-flat`,
`scales-keys.minor.harmonic`, `scales-keys.minor.melodic`.

```ts
interface SpotScaleNoteParams {
  keys?: KeySpec[];                                     // default C, G, D, F
  faults?: ('wrong-letter' | 'missing-sign' | 'extra-sign')[];  // default ['wrong-letter', 'missing-sign']
  clef?: 'treble' | 'bass';                             // default 'treble'
  /** New. Form of a minor key. Default ['harmonic']. */
  forms?: MinorForm[];
  /** New. Default 'up'. */
  direction?: 'up' | 'down' | 'either';
  /** New. 'key': the key signature is drawn (today). 'accidentals': no key signature, every sharp or flat written beside its note (ruling 12). Default 'key'. */
  signature?: 'key' | 'accidentals';
  /** New. 1: spot-mistake, as today. 2: find-in-passage, tap both. Default 1. */
  wrongNotes?: 1 | 2;
}
```

**Passage.** Two 4/4 bars of crotchets holding
`pitch.scale(key.tonic, scaleType(key, form), octave, dir === 'down' ? 'descending' : 'ascending')`.
`octave`: for a **letter** spec, today's rule (4 treble, 3 bass), so old
output does not move; for a key object, `tonicOctave(key, clef)` (0.2).
The passage key is `key` with `signature: 'key'`, or C major with
`'accidentals'` (the pitches are the same; the stave then draws each sign).
With the key signature, raised notes in minor show as accidentals (ruling
12), which the stave does by itself because the pitch differs from the
signature.

**Rng calls.** (1) `spec = rng.pick(keys)`; (2) **only for a minor key**:
`form = rng.pick(forms)`; (3) **only for `direction: 'either'`**:
`dir = rng.pick(['up', 'down'])`; then for each wrong note (once, or twice
with `wrongNotes: 2`): (4) `fault = rng.pick(allowed)`; (5) the position;
(6) `wrong-letter` only: `rng.pick([-1, 1])`. For old params the calls are
(1), (4), (5), (6): today's.

**Allowed faults and positions** (index 0 to 7 in the passage; the tonics at
0 and 7 are never changed):

| Fault | Positions it can take | The wrong note |
| --- | --- | --- |
| `wrong-letter` | `rng.pick([1, 2, 3, 4, 5, 6])` as today | one stave step up or down (call 6), with what the written signature gives that letter: the key signature's accidental (`'key'`), or natural (`'accidentals'`) |
| `missing-sign` | `rng.pick(signed)`: the indices, in ascending order, of notes whose written form needs a sign of their own or from the key signature. `'key'`: every note whose accidental is not 0 **plus** every raised note whose accidental differs from the key signature's (a raised 6th or 7th, which may be a natural: E♮ in F harmonic minor). `'accidentals'`: every note whose accidental is not 0 | `'key'`: a note of the signature becomes natural (drawn with a natural sign, as today); a raised note becomes the signature's note for that letter (G♯ → G in A minor; E♮ → E♭ in F minor). `'accidentals'`: the note becomes natural |
| `extra-sign` (minor only) | indices of degree 6 or 7 whose note in **another** form differs: natural form and melodic going down, the 6th and 7th raised; harmonic, the 6th raised | that note as raised by the melodic form going up (F → F♯ in A harmonic minor) |

A fault is allowed when it has at least one position. If none of the given
faults is allowed, the fault is `wrong-letter` (as today, so the list is
never empty). With `wrongNotes: 2` the second note's position list excludes
the first note's index; if that empties every allowed fault, `wrong-letter`
again (positions 1 to 6 minus the first). For a major key `signed` is exactly
today's list (every note with a sign), so old draws do not move.

**Prompt.** `This should be the scale of {label}, going {up|down}. Tap the one
wrong note.` (`label` = `keyLabel(key, form)` with `formLink`, for example
"A harmonic minor"); with `signature: 'accidentals'` the prompt adds nothing
(the missing signature is visible). `wrongNotes: 2`: `This should be the
scale of {label}, going {up|down}. Tap the two wrong notes.` (Both within 20
words.)

**Explanation** (`spot-mistake`, 40 words at most). The note's number is its
degree counted from the tonic, so going down the first note is note 8:
degree = index + 1 going up, 8 − index going down.

| Fault | Explanation |
| --- | --- |
| `wrong-letter` | `Note {d} of {label} should be {X}. This note is {Y}.` (today's) |
| `missing-sign`, a key-signature note, `'key'` | today's, adding the sentence `The key signature makes every {L} {sharp\|flat}.` |
| `missing-sign`, `'accidentals'`, a signature note | `Note {d} of {label} should be {X}. This note is {L} natural. {key} needs a {sharp\|flat} on every {L}.` |
| `missing-sign`, a raised note | `Note {d} of {label} should be {X}. This note is {Y}. The harmonic minor raises the 7th note.` For melodic going up: `The melodic minor raises the 6th and 7th notes going up.` |
| `extra-sign` | `Note {d} of {label} should be {X}. This note is {Y}.` then one of: natural form `The natural minor uses only the notes of the key signature.`; melodic going down `Going down, the melodic minor uses the notes of the key signature.`; harmonic `The harmonic minor raises only the 7th note.` |

Going down, prefix `Going down, ` to the first sentence when `direction` is
not `'up'` (so the learner knows the counting), within the word limit.

**`wrongNotes: 2`** returns `type: 'find-in-passage'`, `select: 'event'`,
the two places as `targets` (sorted by bar then event), `feature: "wrong
notes"`. The type's own reasons ("1 of your 2 choices is right. Look again at
bar 2.") apply; it cannot name the right notes. This is the Grade 3 paper's
"cross the two wrong notes in C♯ harmonic minor". (One generator returning
two types is allowed: a lesson question declares `type`, and
`content.test.ts` checks the generated type matches.)

Engine check: C♯ harmonic minor C♯ D♯ E F♯ G♯ A B♯ C♯; F♯ harmonic minor F♯
G♯ A B C♯ D E♯ F♯; E harmonic minor descending E5 D♯5 C5 B4 A4 G4 F♯4 E4 (a
raised 7th going down); D melodic minor descending D5 C5 B♭4 A4 G4 F4 E4 D4.

### 2.3 `play-scale-or-triad` (extended)

Serves, adding: `scales-keys.major.a|b-flat|e-flat|e|a-flat`,
`scales-keys.minor.harmonic`, `scales-keys.minor.melodic`,
`scales-keys.degrees.minor`, `harmony.tonic-triad.minor`.

```ts
interface PlayScaleOrTriadParams {
  ask: 'scale' | 'degree' | 'triad';
  keys?: KeySpec[];                       // default C, G, D, F
  degrees?: number[];                     // 2 to 8, default 2 to 8
  showLabels?: boolean;                   // default false
  /** New. Form of a minor key (scale, degree). Default ['harmonic']. */
  forms?: MinorForm[];
  /** New. scale only. Default 'up'. */
  direction?: 'up' | 'down';
}
```

Validation, added: `direction: 'down'` only with `ask: 'scale'`; `forms`
without repeats.

**Rng calls.** (1) `spec = rng.pick(keys)`; (2) **only for a minor key and
`ask` `scale` or `degree`**: `form = rng.pick(forms)`; (3) `degree` only:
`n = rng.pick(degrees)`. Old params: (1) and, for `degree`, (3): today's.

**Keyboard.** A natural tonic: `nat(tonic, 4)` to `nat(tonic, 5)`, as today.
A sharp or flat tonic: `whiteBelow(tonic in octave 4)` to `whiteAbove(tonic in
octave 5)`. Engine check: B♭ A4 to B5, E♭ D4 to E5, A♭ G4 to A5, F♯ F4 to G5,
C♯ C4 to D5 (every one at most 9 white keys).

**Targets.** `scale`: `pitch.scale(key.tonic, scaleType(key, form), 4, dir)`
(8 notes; going down they start on the tonic in octave 5), `sequence`,
`exact`. `degree`: note n of the ascending scale of that form. `triad`:
`pitch.triadPitches({ root: key.tonic, quality: key.mode, inversion: 0 }, 4)`,
`together`, `exact`. The keyboard marks by MIDI number, so B♯ (C♯ harmonic
minor) is the key C, which is right: the engine spells it, the keyboard
sounds it.

**Prompts.** `Play the scale of {label}, going {up|down}.`, `Play note {n} of
the scale of {label}.`, `Play the tonic {triad} of {key}.` (`label` with the
form for a minor key, for example "F♯ melodic minor"; for melodic going down
the scale is the natural minor's notes, and the prompt still says "melodic
minor, going down"). Old params give today's prompts word for word.

Engine check: G melodic minor down G5 F5 E♭5 D5 C5 B♭4 A4 G4; B♭ major up
B♭4 C5 D5 E♭5 F5 G5 A5 B♭5; A minor triad A4 C5 E5.

### 2.4 `tone-or-semitone` (extended)

Serves, adding: `scales-keys.minor.harmonic`.

```ts
interface ToneOrSemitoneParams {
  source?: 'keyboard' | 'major-scale' | 'minor-scale';   // new value 'minor-scale'
  /** major-scale: major keys (letters or objects); minor-scale: minor key objects. Default C, G, D, F (letters). */
  keys?: KeySpec[];
  /** New, minor-scale only. Default ['harmonic']. */
  forms?: MinorForm[];
}
```

Validation, added: with `major-scale` every key is major; with
`minor-scale` `keys` must be given and every key is minor.

**Rng calls.** `keyboard`, `major-scale`: today's (pick, `int(1, 7)`, final
shuffle). `minor-scale`: (1) `spec = rng.pick(keys)`; (2) `form =
rng.pick(forms)`; (3) `d = rng.int(1, 7)`; (4) final shuffle.

`major-scale` with a key object works as today; the exhibit keyboard is C4
to C6 (A♭4 to A♭5 and B♭4 to B♭5 fit). `mid` names black keys with flats
when the key's signature has flats, as today.

**`minor-scale`.** Notes `a`, `b` = notes d and d+1 of `pitch.scale(key.tonic,
scaleType(key, form), 4)`; gap = `toMidi(b) − toMidi(a)` (1, 2 or 3).
Exhibit keyboard C4 to C6 with the two notes highlighted (`formatPitch`, so
B♯4 is written `B#4`, which the keyboard places on C5: the builder checks
this in a test). Options, always three, in this priority before the final
shuffle: the answer, then the other two of `A {tone}`, `A {semitone}`,
`Three {semitone plural}`. The third option is offered for every form, so its
presence never gives the answer away.

Engine-checked steps (semitones from note 1 to 8): natural 2 1 2 2 1 2 2;
harmonic 2 1 2 2 1 3 1; melodic going up 2 1 2 2 2 2 1. So in harmonic minor
the semitones are notes 2 to 3, 5 to 6 and 7 to 8, and notes 6 to 7 are three
semitones apart (A harmonic minor: F to G♯).

Prompt: `In {tonic} {formLink} minor, what is the step from note {d} ({a}) to
note {d+1} ({b})?` (at most 20 words with any key; melodic adds no "going
up": this source always uses the ascending form).

Reasons (`mid`, `mid1`, `mid2`: the keys between, named as today):

| Answer | Chosen | Reason |
| --- | --- | --- |
| tone | semitone | today's |
| semitone | tone | today's |
| tone | three semitones | `{a} and {b} have one key between them, {mid}, so they are a {tone} apart, not three {semitones}.` |
| semitone | three semitones | `{a} and {b} are neighbouring keys with nothing between them, so they are a {semitone} apart, not three {semitones}.` |
| three semitones | tone or semitone | `{a} and {b} have two keys between them, {mid1} and {mid2}, so they are three {semitones} apart: wider than a {tone}.` |

Each adds one sentence for the form: harmonic `In a harmonic minor scale,
notes 6 to 7 are three {semitones} apart.`; natural `In a natural minor
scale, the {semitones} are notes 2 to 3 and 5 to 6.`; melodic `Going up, the
melodic minor's {semitones} are notes 2 to 3 and 7 to 8.` (`{semitones}` is
`[[semitone|semitones]]`). Keep within 40 words; the form sentence is dropped
when it would pass.

### 2.5 `needs-accidental` (new)

Serves: `scales-keys.accidentals.needed`. Type: `find-in-passage`. Grade 2
paper: "mark the notes that need accidentals"; Grade 3: "which bars do not
need accidentals".

```ts
interface NeedsAccidentalParams {
  /** Keys with at least one sharp or flat in the written melody. Default ['D', 'F', 'A']. */
  keys?: KeySpec[];
  /** Form of a minor key. Only 'harmonic' and 'natural' (a melodic tune needs a direction). Default ['harmonic']. */
  forms?: ('natural' | 'harmonic')[];
  /** 'event': tap each note that needs a sign; 'bar': tap each bar that needs none. Default 'event'. */
  select?: 'event' | 'bar';
  clef?: 'treble' | 'bass';                // default 'treble'
  bars?: number;                           // 2 to 4, default 3 ('bar' needs at least 3)
}
```

Validation: refuse a key whose scale, in some allowed form, has no sharp or
flat at all (C major; A minor when `forms` includes `natural`). A harmonic
minor is fine (G♯). `select: 'bar'` needs `bars` of at least 3.

**The melody** is written with **no key signature** (passage key C major)
and **every note natural**: the pitches in the passage are the letters and
octaves of the true notes with `accidental: 0`, so the stave draws no signs.
The true notes, in the key and form, decide the targets.

- Rhythm: each bar is one of `[c c c c]`, `[m c c]`, `[c c m]`, `[c m c]` (4/4),
  the last bar always `[c c m]`.
- Pitches: scale steps as in 2.1.3 (`tonicOctave`, the form's scale), walking
  from a start step by −2, −1, 1 or 2 within steps −1 to 7; the last note is
  the tonic (step 0 or 7, whichever is nearer the previous note), and the
  attempt is refused if that last move is more than 2 steps. In minor the
  walk never moves between the 6th and 7th notes (steps 5 and 6, or −2 and
  −1), so the harmonic minor's three-semitone step never appears.
- **One sign per letter per bar.** A note that needs a sign is the only note
  of its letter in its bar. This keeps the answer independent of the
  accidental bar rule (a second F♯ in a bar needs no sign of its own, and the
  question would become ambiguous).
- Accepted when: at least 1 and at most 6 targets with `select: 'event'`;
  with `'bar'`, at least one bar that needs a sign and at least one that
  does not.

**Rng calls**, per attempt (up to 100; then `TheoryError`): (1) `spec =
rng.pick(keys)` and (2) for a minor key `form = rng.pick(forms)`, both
**before** the loop; inside each attempt: (3) one `rng.pick(PATTERNS)` per bar
except the last; (4) `start = rng.pick([0, 2, 4, 7])`; (5) one
`rng.pick(steps that stay in range and obey the minor rule)` per further note
except the last. No final shuffle.

**Targets.** `'event'`: every note whose true accidental is not 0. `'bar'`:
every bar with no such note. Feature text: `notes that need a sharp or flat`
/ `bars that need no sharps or flats`.

Prompts: `This melody is in {key}, with no {key-signature}. Tap every note
that needs a sharp or flat.` / `... Tap every bar that needs no sharps or
flats.` (19 and 20 words with "F♯ minor".) For a minor key the form is part
of the key name only when it is natural: `This melody is in {tonic} natural
minor, ...`; harmonic, the default form of a minor-key melody, is just
"{tonic} minor".

Engine check: in F minor with no signature, the raised 7th is E natural, so
E needs no sign but A♭, B♭, D♭ and E♭ would; F minor's signature is B♭ E♭ A♭
D♭. In G minor the targets are B♭, E♭ and F♯ (harmonic).

### 2.6 `major-or-minor-by-ear` (new)

Serves: `intervals.quality.hear` (triad, interval, perfect),
`intervals.quality.perfect` (perfect), `harmony.tonic-triad.minor` (triad),
`scales-keys.key.identify` (melody). The `scale` ask is listening practice
for the minor lessons; it gives evidence for `intervals.quality.hear` (the
3rd of the scale is what is heard).

```ts
interface MajorOrMinorByEarParams {
  ask: 'scale' | 'triad' | 'melody' | 'interval' | 'perfect';
  /** scale, triad, interval, perfect: tonics in octave 4. Default C, D, E, F, G, A (naturals). */
  tonics?: PitchClass[];
  /** scale: the minor form heard. Default ['harmonic']. */
  forms?: MinorForm[];
  /** melody: keys. Default C, G, F major and A, E, D minor. */
  keys?: KeySpec[];
  /** interval: 2, 3, 6, 7. Default [3, 6]. */
  numbers?: (2 | 3 | 6 | 7)[];
  /** perfect: 4, 5, 8. Default [4, 5, 8]. */
  perfects?: (4 | 5 | 8)[];
  bpm?: number;                            // 40 to 160; default 90 (scale, melody), 60 (triad, interval, perfect)
}
```

Every clip passage is treble clef, key C major (accidentals carried by the
pitches; a clip is never shown), so no key signature matters.

| ask | Rng calls | Clip | Options (fixed order, no shuffle) |
| --- | --- | --- | --- |
| `scale` | (1) `tonic = rng.pick(tonics)`; (2) `quality = rng.pick(['major', 'minor'])`; (3) minor only: `form = rng.pick(forms)` | two 4/4 bars of crotchets, `pitch.scale(tonic, type, 4)` going up | `Major`, `Minor` |
| `triad` | (1) tonic; (2) quality | one 4/4 bar: root, 3rd, 5th as crotchets, then the three together as a crotchet (`triadPitches`, octave 4) | `Major`, `Minor` |
| `melody` | (1) `spec = rng.pick(keys)`; (2) `contour = rng.pick(CONTOURS)` (2.1.3) | the `melody-key` melody, treble | `Major`, `Minor` |
| `interval` | (1) tonic; (2) `n = rng.pick(numbers)`; (3) `quality = rng.pick(['major', 'minor'])` | one 4/4 bar of two minims (tonic, then `transpose(tonic, {quality, number: n}, 'up')`), then a bar with both as a semibreve chord | `Major {n}th`, `Minor {n}th` (ordinal, links as 0.3) |
| `perfect` | (1) tonic; (2) `n = rng.pick(perfects)` | as `interval` with a perfect n | one per entry of `perfects`, in the order 4, 5, 8: `Perfect 4th`, `Perfect 5th`, `Perfect 8th (octave)`, `perfect` linked as 0.3 |

Prompts: `Is this scale major or minor?`, `Is this chord major or minor?`,
`Is this tune major or minor?`, `Is this interval major or minor?`, `Which
interval is this?`

Reasons describe the sound (by-ear rule):

| ask | Chosen (wrong) | Reason |
| --- | --- | --- |
| `scale` | Major (it was minor) | `The 3rd note is low, only three {semitones} above the first, which gives the darker minor sound. This scale is minor.` (harmonic adds `Listen for the wide step near the top.` when within 40 words) |
| `scale` | Minor (it was major) | `The 3rd note is high, four {semitones} above the first, which gives the bright major sound. This scale is major.` |
| `triad` | Major / Minor | `The middle note is {low\|high}: a {minor\|major} 3rd above the bottom note. That is the {darker\|brighter} sound of a {minor-triad\|major-triad} link.` |
| `melody` | Major / Minor | `This tune sounds {darker\|brighter}: it is built on a {minor\|major} scale and ends on its first note. It is {minor\|major}.` |
| `interval` | the other quality | `The top note is a {semitone} {lower\|higher} than in a {major\|minor} {n}th, so it sounds {darker\|brighter}. This is a {minor\|major} {n}th.` |
| `perfect` | another number | `{Chosen} would be {k} {semitones} wide; these notes are {m} apart. {Hint}` with Hint: octave `An octave sounds like the same note, higher.`; 5th `A perfect 5th sounds open and wide.`; 4th `A perfect 4th sounds open but closer.` |

Engine check: the major/minor 3rd above C is E/E♭ (4 and 3 semitones), the
major/minor 6th above A is F♯/F (9 and 8), perfect 4th, 5th and octave are 5,
7 and 12 semitones. Owner question in section 8 on the listening hints.
