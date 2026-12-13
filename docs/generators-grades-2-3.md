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
| `spot-scale-note` | `find-in-passage` | `scales-keys.major.c`, `scales-keys.major.g`, `scales-keys.major.d`, `scales-keys.major.f`, `scales-keys.major.a`, `scales-keys.major.b-flat`, `scales-keys.major.e-flat`, `scales-keys.major.e`, `scales-keys.major.a-flat`, `scales-keys.signature.read`, `scales-keys.minor.harmonic`, `scales-keys.minor.melodic` | `{"id":"spot-scale-note","params":{"keys":[{"tonic":{"letter":"C","accidental":1},"mode":"minor"},{"tonic":{"letter":"F","accidental":1},"mode":"minor"}],"wrongNotes":2}}` | (planned, C3) A harmonic minor scale with two wrong notes; tap both. |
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
| `tap-note-values` | `tap-rhythm` | `rhythm.pulse.steady`, `rhythm.perform.crotchet-minim`, `rhythm.perform.semibreve`, `rhythm.perform.quaver`, `rhythm.perform.semiquaver`, `rhythm.perform.dotted`, `rhythm.perform.triple-time`, `rhythm.perform.minim-beat`, `rhythm.perform.triplet`, `rhythm.perform.compound` | `{"id":"tap-note-values","params":{"time":{"beats":2,"beatUnit":2},"values":[{"value":"minim","dots":0},{"value":"crotchet","dots":0},{"value":"semibreve","dots":0}],"bars":2,"bpm":60}}` | (planned, C1a) A rhythm in 2/2 to tap against a minim pulse. |
|  |  |  | `{"id":"tap-note-values","params":{"time":{"beats":2,"beatUnit":4},"values":[{"value":"crotchet","dots":0},{"value":"quaver","dots":0}],"triplets":true,"bars":2,"bpm":66}}` | (planned, C1a) A 2/4 rhythm with quaver triplets to tap. |
|  |  |  | `{"id":"tap-note-values","params":{"time":{"beats":6,"beatUnit":8},"values":[{"value":"crotchet","dots":1},{"value":"crotchet","dots":0},{"value":"quaver","dots":0}],"bars":2,"bpm":56}}` | (planned, C1a) A 6/8 rhythm to tap. |
| `tap-rests-and-ties` | `tap-rhythm` | `rhythm.perform.rests`, `rhythm.perform.ties` | `{"id":"tap-rests-and-ties","params":{"time":{"beats":6,"beatUnit":8},"values":[{"value":"crotchet","dots":1},{"value":"crotchet","dots":0},{"value":"quaver","dots":0}],"rests":[{"value":"quaver","dots":0},{"value":"crotchet","dots":1}],"bars":2,"bpm":56}}` | (planned, C1a) A 6/8 rhythm with rests to tap. |
| `complete-the-bar` | `complete-bar` | `rhythm.note-values.dotted`, `rhythm.rests.values`, `rhythm.time.complete-bar`, `rhythm.time.minim-beat`, `rhythm.time.quaver-beat`, `rhythm.time.compound`, `rhythm.grouping.minim-and-quaver-beats`, `rhythm.grouping.compound` | `{"id":"complete-the-bar","params":{"time":{"beats":3,"beatUnit":2},"values":[{"value":"minim","dots":0},{"value":"crotchet","dots":0},{"value":"semibreve","dots":0}]}}` | (planned, C1a) A short bar in 3/2; add the missing note. |
|  |  |  | `{"id":"complete-the-bar","params":{"time":{"beats":6,"beatUnit":8},"values":[{"value":"crotchet","dots":1},{"value":"crotchet","dots":0},{"value":"quaver","dots":0}],"missing":"rest"}}` | (planned, C1a) A short bar in 6/8; add the missing rest. |
| `spot-the-bar` | `spot-mistake` | `rhythm.time.read-signature`, `rhythm.time.complete-bar`, `rhythm.time.minim-beat`, `rhythm.time.quaver-beat`, `rhythm.time.compound` | `{"id":"spot-the-bar","params":{"time":{"beats":9,"beatUnit":8},"values":[{"value":"crotchet","dots":1},{"value":"crotchet","dots":0},{"value":"quaver","dots":0}]}}` | (planned, C1a) Three bars of 9/8; one has the wrong number of quavers. |
| `place-bar-lines` | `place-bar-lines` | `rhythm.time.add-bar-lines` | `{"id":"place-bar-lines","params":{"time":{"beats":3,"beatUnit":8},"values":[{"value":"quaver","dots":0},{"value":"crotchet","dots":0},{"value":"semiquaver","dots":0}],"bars":3}}` | (planned, C1a) A 3/8 passage with no bar lines. |
|  |  |  | `{"id":"place-bar-lines","params":{"time":{"beats":12,"beatUnit":8},"values":[{"value":"crotchet","dots":1},{"value":"crotchet","dots":0},{"value":"quaver","dots":0}],"bars":2,"melody":"tune"}}` | (planned, C1a) A 12/8 tune with no bar lines. |
| `count-beats` | `multiple-choice` | `rhythm.note-values.dotted`, `rhythm.note-values.compare`, `rhythm.note-values.demisemiquaver`, `rhythm.ties.read`, `rhythm.time.read-signature`, `rhythm.time.identify`, `rhythm.time.minim-beat`, `rhythm.time.quaver-beat`, `rhythm.time.compound`, `rhythm.time.classify` | `{"id":"count-beats","params":{"ask":"meaning","times":[{"beats":2,"beatUnit":2},{"beats":3,"beatUnit":2},{"beats":4,"beatUnit":2}]}}` | (planned, C1b) What the numbers of 2/2, 3/2 or 4/2 mean. |
|  |  |  | `{"id":"count-beats","params":{"ask":"fits","showBar":true,"times":[{"beats":2,"beatUnit":4},{"beats":3,"beatUnit":2},{"beats":3,"beatUnit":8}]}}` | (planned, C1b) Which Grade 2 time signature fits the bar shown. |
|  |  |  | `{"id":"count-beats","params":{"ask":"metre","times":[{"beats":6,"beatUnit":8},{"beats":9,"beatUnit":8},{"beats":12,"beatUnit":8},{"beats":3,"beatUnit":4}]}}` | (planned, C1b) Name a time signature as simple or compound, duple, triple or quadruple. |
|  |  |  | `{"id":"count-beats","params":{"ask":"exchange","values":[{"value":"quaver","dots":1},{"value":"demisemiquaver","dots":0},{"value":"semiquaver","dots":0}]}}` | (planned, C1b) How many demisemiquavers last as long as one dotted quaver. |
| `fix-beaming` | `fix-beaming` | `rhythm.grouping.beams`, `rhythm.grouping.minim-and-quaver-beats`, `rhythm.grouping.compound` | `{"id":"fix-beaming","params":{"time":{"beats":2,"beatUnit":2}}}` | (planned, C1b) A badly beamed bar of 2/2. |
|  |  |  | `{"id":"fix-beaming","params":{"time":{"beats":9,"beatUnit":8}}}` | (planned, C1b) A badly beamed bar of 9/8. |
| `choose-note-value` | `multiple-choice` | `rhythm.note-values.crotchet-minim`, `rhythm.note-values.semibreve`, `rhythm.note-values.quaver`, `rhythm.note-values.semiquaver`, `rhythm.note-values.compare`, `rhythm.note-values.breve`, `rhythm.note-values.demisemiquaver`, `rhythm.rests.values`, `rhythm.rests.whole-bar` | `{"id":"choose-note-value","params":{"kind":"rest","question":"whole-bar","time":{"beats":4,"beatUnit":2}}}` | (planned, C1b) Which rest is a whole bar of silence in 4/2 (the breve rest). |
|  |  |  | `{"id":"choose-note-value","params":{"values":[{"value":"demisemiquaver","dots":0},{"value":"semiquaver","dots":0},{"value":"quaver","dots":0}]}}` | (planned, C1b) Which of three glyphs is the named short note. |
| `match-note-values` | `match-up` | `rhythm.note-values.crotchet-minim`, `rhythm.note-values.semibreve`, `rhythm.note-values.quaver`, `rhythm.note-values.semiquaver`, `rhythm.note-values.dotted`, `rhythm.note-values.breve`, `rhythm.note-values.demisemiquaver`, `rhythm.rests.values` | `{"id":"match-note-values","params":{"match":"count","unit":{"value":"demisemiquaver","dots":0},"values":[{"value":"semiquaver","dots":0},{"value":"quaver","dots":0},{"value":"quaver","dots":1}]}}` | (planned, C1b) Match glyphs with how many demisemiquavers they last. |
| `order-note-values` | `ordering` | `rhythm.note-values.semibreve`, `rhythm.note-values.dotted`, `rhythm.note-values.compare`, `rhythm.note-values.breve`, `rhythm.note-values.demisemiquaver`, `rhythm.rests.values` | `{"id":"order-note-values","params":{"values":[{"value":"demisemiquaver","dots":0},{"value":"semiquaver","dots":0},{"value":"quaver","dots":0},{"value":"breve","dots":0}],"count":4}}` | (planned, C1b) Put glyphs from demisemiquaver to breve in order. |
| `rewrite-values` | `multiple-choice` | `rhythm.time.rewrite-values` | `{"id":"rewrite-values","params":{"direction":"half"}}` | (planned, C1b) A bar; which bar is it in notes of half the value. |
|  |  |  | `{"id":"rewrite-values","params":{"direction":"double","ask":"time"}}` | (planned, C1b) A bar rewritten in notes of twice the value; which time signature. |
| `name-note-on-stave` | `note-on-stave` | `pitch.treble.lines`, `pitch.treble.spaces`, `pitch.treble.ledger`, `pitch.treble.two-ledger`, `pitch.treble.many-ledger`, `pitch.bass.lines`, `pitch.bass.spaces`, `pitch.bass.ledger`, `pitch.bass.two-ledger`, `pitch.bass.many-ledger`, `pitch.accidentals.read`, `pitch.accidentals.write` | `{"id":"name-note-on-stave","params":{"mode":"identify","clef":"treble","low":{"letter":"F","accidental":0,"octave":3},"high":{"letter":"E","accidental":0,"octave":6}}}` | (planned, C2) A treble note up to three ledger lines away; name it. |
| `play-written-note` | `play-keyboard` | `pitch.treble.lines`, `pitch.treble.spaces`, `pitch.treble.ledger`, `pitch.treble.two-ledger`, `pitch.treble.many-ledger`, `pitch.bass.lines`, `pitch.bass.spaces`, `pitch.bass.ledger`, `pitch.bass.two-ledger`, `pitch.bass.many-ledger`, `pitch.keyboard.find-notes`, `pitch.accidentals.read` | `{"id":"play-written-note","params":{"clef":"bass","low":{"letter":"A","accidental":0,"octave":1},"high":{"letter":"G","accidental":0,"octave":4},"octaves":2}}` | (planned, C2) A bass note up to three ledger lines away; play it. |
| `same-note-other-clef` | `multiple-choice` | `pitch.clefs.same-note`, `pitch.clefs.compare` | `{"id":"same-note-other-clef","params":{"range":"three-ledger"}}` | (planned, C2) The same note in the other clef, from a wider range. |
|  |  |  | `{"id":"same-note-other-clef","params":{"ask":"higher"}}` | (planned, C2) A treble note and a bass note; which sounds higher. |
| `same-note-other-clef` | `place-notes` | `pitch.clefs.same-note`, `pitch.clefs.compare` | `{"id":"same-note-other-clef","params":{"ask":"write","notes":3}}` | Three notes in one clef; write them at the same pitch in the other. |
| `choose-clef` | `multiple-choice` | `pitch.clefs.choose` | `{"id":"choose-clef","params":{}}` | (planned, C2) The same written note on a treble and a bass stave; which is the named note. |
| `octave-transpose` | `multiple-choice` | `pitch.transpose.octave` | `{"id":"octave-transpose","params":{}}` | (planned, C2) A treble melody; which bass stave shows it an octave lower. |
| `octave-transpose` | `place-notes` | `pitch.transpose.octave` | `{"id":"octave-transpose","params":{"answer":"write","from":"bass"}}` | A bass melody; write it an octave higher in the treble clef. |
| `interval-by-number` | `multiple-choice` | `intervals.number.read` | `{"id":"interval-by-number","params":{"keys":[{"tonic":{"letter":"E","accidental":-1},"mode":"major"},{"tonic":{"letter":"D","accidental":0},"mode":"minor"}]}}` | An interval above the tonic of E♭ major or D minor; name its number. |
| `interval-place` | `note-on-stave` | `intervals.number.write` | `{"id":"interval-place","params":{"keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"},{"tonic":{"letter":"B","accidental":-1},"mode":"major"}]}}` | Put the note an interval above the key note of A minor or B♭ major. |
| `interval-quality` | `multiple-choice` | `intervals.quality.perfect`, `intervals.quality.major-minor` | `{"id":"interval-quality","params":{}}` | An interval above the tonic; perfect, major or minor. |
|  |  |  | `{"id":"interval-quality","params":{"ask":"full","keys":[{"tonic":{"letter":"F","accidental":1},"mode":"minor"},{"tonic":{"letter":"E","accidental":0},"mode":"major"}]}}` | Name an interval above the tonic by type and number. |
| `interval-write` | `place-notes` | `intervals.number.write`, `intervals.quality.write` | `{"id":"interval-write","params":{"by":"number","keys":["F","G",{"tonic":{"letter":"A","accidental":0},"mode":"minor"}]}}` | Write the note a numbered interval above the tonic. |
|  |  |  | `{"id":"interval-write","params":{"by":"quality","keys":[{"tonic":{"letter":"F","accidental":1},"mode":"minor"}]}}` | Write the note a named interval (type and number) above F♯. |
| `triad-complete` | `place-notes` | `harmony.tonic-triad.build`, `harmony.tonic-triad.minor` | `{"id":"triad-complete","params":{"keys":[{"tonic":{"letter":"D","accidental":0},"mode":"minor"},"A",{"tonic":{"letter":"E","accidental":-1},"mode":"major"}]}}` | A tonic triad with one note missing; add it. |
| `scale-complete` | `place-notes` | `scales-keys.major.a`, `scales-keys.major.b-flat`, `scales-keys.major.e-flat`, `scales-keys.major.e`, `scales-keys.major.a-flat`, `scales-keys.minor.harmonic`, `scales-keys.minor.melodic` | `{"id":"scale-complete","params":{"keys":[{"tonic":{"letter":"A","accidental":0},"mode":"minor"}],"blanks":"raised"}}` | A harmonic minor scale with its raised 7th left blank. |
|  |  |  | `{"id":"scale-complete","params":{"keys":["D",{"tonic":{"letter":"E","accidental":-1},"mode":"major"}],"blanks":3,"signature":"accidentals","direction":"down"}}` | A major scale going down, three notes blank, written with accidentals. |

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

New skill ids (authoring guide section 9, Appendix A of the plan) and what
serves each. When C5 adds these rows to `coverage.ts`, the Grade 1 doc's
quick-reference skills cells for the extended generators must also gain the
new ids (or the parser must take the union of both docs), because
`doc-examples.test.ts` compares each row's skills with the coverage map.

**Covered by generators:**

| Skill id | Generator(s) |
| --- | --- |
| `rhythm.time.minim-beat` | `complete-the-bar`, `spot-the-bar`, `count-beats` (2/2, 3/2, 4/2) |
| `rhythm.time.quaver-beat` | `complete-the-bar`, `spot-the-bar`, `count-beats` (3/8) |
| `rhythm.time.rewrite-values` | `rewrite-values` |
| `rhythm.time.compound` | `complete-the-bar`, `spot-the-bar`, `count-beats` (6/8, 9/8, 12/8) |
| `rhythm.time.classify` | `count-beats` (`metre`) |
| `rhythm.note-values.breve` | `choose-note-value`, `match-note-values`, `order-note-values` |
| `rhythm.note-values.demisemiquaver` | `choose-note-value`, `match-note-values`, `order-note-values`, `count-beats` (`exchange`) |
| `rhythm.grouping.minim-and-quaver-beats` | `fix-beaming`, `complete-the-bar` (`checkGrouping`) |
| `rhythm.grouping.compound` | `fix-beaming`, `complete-the-bar` |
| `rhythm.perform.minim-beat` | `tap-note-values` |
| `rhythm.perform.triplet` | `tap-note-values` (`triplets`) |
| `rhythm.perform.compound` | `tap-note-values` |
| `pitch.treble.two-ledger`, `pitch.bass.two-ledger` | `name-note-on-stave`, `play-written-note` |
| `pitch.treble.many-ledger`, `pitch.bass.many-ledger` | `name-note-on-stave`, `play-written-note` |
| `pitch.clefs.choose` | `choose-clef` |
| `pitch.clefs.compare` | `same-note-other-clef` (`higher`) |
| `pitch.transpose.octave` | `octave-transpose` |
| `scales-keys.major.a` | `play-scale-or-triad`, `spot-scale-note`, `key-facts`, `scale-complete` |
| `scales-keys.major.b-flat` | `play-scale-or-triad`, `spot-scale-note`, `key-facts`, `scale-complete` |
| `scales-keys.major.e-flat` | `play-scale-or-triad`, `spot-scale-note`, `key-facts`, `scale-complete` |
| `scales-keys.major.e` | `play-scale-or-triad`, `spot-scale-note`, `key-facts`, `scale-complete` |
| `scales-keys.major.a-flat` | `play-scale-or-triad`, `spot-scale-note`, `key-facts`, `scale-complete` |
| `scales-keys.minor.relative` | `key-facts` (`relative`) |
| `scales-keys.minor.harmonic` | `play-scale-or-triad`, `spot-scale-note`, `tone-or-semitone` (`minor-scale`), `scale-complete` |
| `scales-keys.minor.melodic` | `play-scale-or-triad`, `spot-scale-note`, `scale-complete` |
| `scales-keys.signature.read-minor` | `key-facts` (`name-key` with minor keys) |
| `scales-keys.key.identify` | `key-facts` (`melody-key`), `major-or-minor-by-ear` (`melody`) |
| `scales-keys.accidentals.needed` | `needs-accidental` |
| `scales-keys.degrees.minor` | `key-facts` (degree asks in minor), `play-scale-or-triad` (`degree`) |
| `intervals.quality.perfect` | `interval-quality`, `major-or-minor-by-ear` (`perfect`) |
| `intervals.quality.major-minor` | `interval-quality` |
| `intervals.quality.write` | `interval-write` (`by: 'quality'`) |
| `intervals.quality.hear` | `major-or-minor-by-ear` |
| `harmony.tonic-triad.minor` | `key-facts` (`from-triad`, `is-tonic-triad`), `play-scale-or-triad` (`triad`), `triad-complete`, `major-or-minor-by-ear` (`triad`) |

Also extended: `intervals.number.write` gains `interval-write`;
`harmony.tonic-triad.build` gains `triad-complete`.

**Left to authored questions:**

| Skill id | Why |
| --- | --- |
| `rhythm.time.symbols` | C and ¢ are two facts; the plan authors them as `match-up` in `g2-rhythm-01`. |
| `rhythm.note-values.triplet` | How long a triplet group lasts, a triplet without its 3, mixed-value triplets: read-only at Grade 2 (ruling 15), few enough to author. `tap-note-values` serves the performing skill. |
| `terms.words.modifiers`, `terms.signs.octave`, `terms.signs.bars-and-endings` | Vocabulary, as at Grade 1. |
| `score-reading.passage.key-and-shape` | Authored `find-in-passage` and `multiple-choice` around one melody, as at Grade 1. `key-facts` `melody-key` can be used in those lessons as practice. |

No skill id exists for the **natural minor**, which owner ruling 8 now
includes. The generators can draw it (`forms: ["natural"]`) but have no
skill to report it under; see section 8.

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

## 3. Rhythm generators: bars (task C1a)

C1a owns `shared/bars.ts` and the folders `tap-note-values`,
`tap-rests-and-ties`, `complete-the-bar`, `spot-the-bar`, `place-bar-lines`.
It needs B1 (owner rulings 3 to 6 in `beamGroups` and `groupingProblems`)
and B5 (`beats()` per ruling 7, TAP accepting triplets and compound time).

### 3.0 Shared changes

**Time signatures.** A new `gradeTimeSchema` in `shared/params.ts` accepts
the Grade 1 to 3 signatures: 2/4, 3/4, 4/4, 2/2, 3/2, 4/2, 3/8, 6/8, 9/8,
12/8 (an optional `symbol` as in platform 2.1 is allowed and changes only
the drawing). `simpleTimeSchema` stays as it is. Each generator below says
which of the two it uses. Every comparison of time signatures compares
`beats` and `beatUnit` only (platform 2.1).

Engine check (`rhythm.beatInfo`, `describeBeat`):

| Time | Kind, name | Felt beat | Count unit | `describeBeat(t, 'uk')` |
| --- | --- | --- | --- | --- |
| 2/2, 3/2, 4/2 | simple duple, triple, quadruple | minim | minim | "two minim beats in a bar" (three, four) |
| 3/8 | simple triple | quaver | quaver | "three quaver beats in a bar" |
| 6/8, 9/8, 12/8 | compound duple, triple, quadruple | dotted crotchet | quaver | "two dotted crotchet beats in a bar, with three quavers in each beat" (three, four) |

US: "two half note beats in a measure", "two dotted quarter note beats in a
measure, with three eighth notes in each beat".

**Lengths in words.** Every generated length in a time signature uses the
B5 `beats(len, time)` helper, never the 4/4-style count: x/4 exactly as
today ("1½ beats"); 2/2, 3/2, 4/2 "{n} `[[minim|minim]]` beats"; 3/8 "{n}
`[[quaver|quaver]]` beats"; compound time in quavers by name ("7
`[[quaver|quavers]]`"). Engine `countLength`: a dotted crotchet in 6/8 is 3
(quavers), a crotchet in 2/2 is ½ (minim beat), a breve in 4/2 is 4. A
generator that writes its own count (for example `spot-the-bar`'s runs)
calls the helper with the passage's time, so the same code gives "2 beats"
in 4/4 and "2 quavers" in 6/8.

**The bar builder** (`shared/bars.ts` `allowedAt`), rules for the new times:

1. **Fits** (unchanged).
2. **Off the beat, end by the next beat** (unchanged in code). It already
   uses the felt beat (`rhythm.beatLength`): minim in 2/2, quaver in 3/8,
   dotted crotchet in compound time. So in 6/8 a crotchet may follow a
   quaver inside one beat (quaver, crotchet), and a dotted crotchet starting
   on the second quaver of a beat is refused.
3. **Do not cross the middle of a quadruple bar** after beat 1: today 4/4
   only; now 4/4, **4/2 and 12/8** (owner: the 4/4 half-bar rule applies in
   4/2 and 12/8). Duple and triple bars have no middle rule. *This changes
   output only for 4/2, which `simpleTimeSchema` already accepted but no
   lesson or mock uses (checked: no `"beatUnit": 2` with 4 beats in
   `content/`); the pin test of 0.1 proves it.*
4. New candidate kind **`triplet`**: three quavers with
   `tuplet: { actual: 3, normal: 2 }`, lasting one crotchet, allowed only
   on a whole crotchet beat in 2/4, 3/4 or 4/4 (owner ruling 15: learners
   tap quaver triplets only). It is appended **after** the note and rest
   candidates, so a candidate list without it is unchanged and old picks do
   not move. Its three events are pushed together and count as one `pick`.
   Engine check: each triplet quaver lasts 1/12 of a semibreve, so three last
   1/4, one crotchet; `rhythm.tupletGroups` makes them one complete group.

Every generated bar is still checked with `rhythm.groupingProblems` where
the generator did so before, and with B1's rulings that check also enforces:
one rest per silent beat in 3/2, 3/8 and 9/8 (ruling 6); in a dotted beat a
crotchet rest may cover the first two quavers, not the last two (ruling 4);
no dotted rests in simple time (ruling 5).

### 3.1 `tap-note-values` (extended)

Serves, adding: `rhythm.perform.minim-beat` (2/2, 3/2, 4/2),
`rhythm.perform.triplet` (`triplets`), `rhythm.perform.compound` (6/8, 9/8,
12/8).

```ts
interface TapNoteValuesParams {
  time: TimeSignature;                  // now gradeTimeSchema (compound allowed)
  values: Duration[];                   // as today; no breve (ruling 2), no demisemiquaver (ruling 16)
  require?: Duration[];
  bars: number;                         // 1 to 4
  bpm: number;                          // felt beats per minute, limits below
  showNotation?: boolean;
  listenFirst?: boolean;
  /** New. Allow quaver triplet groups (2/4, 3/4, 4/4 only). Default false. */
  triplets?: boolean;
  /** New. With triplets: at least one triplet group appears. Default true. */
  requireTriplet?: boolean;
}
```

Validation, added: compound time needs `bpm` 50 to 66 (ruling 16, in dotted
crotchet beats); `triplets` needs 2/4, 3/4 or 4/4, a crotchet among the
beats it can fill, and `bpm` at most 72 (ruling 16); breve and
demisemiquaver values are refused. Old params are unaffected (none use
compound time, breves or triplets).

Rng calls: as today (one `pick` per symbol from the allowed candidates; the
whole build retried until `require` is met). With `triplets`, the triplet
candidate is the last in each allowed list; `requireTriplet` is checked with
`require`. No other draws.

2/2 at a minim pulse (`g2-rhythm-01`) and 3/8 at a quaver pulse
(`g2-rhythm-03`) already build today; C1a adds tests that pin both, with
`bpm` 50 to 80 for minim beats and 60 to 100 for quaver beats as the
lesson's recommended range (not validated: an author may go outside).

Compound patterns the lesson `g3-rhythm-03` asks for come from `values`:
`[crotchet, quaver]` gives crotchet-quaver and quaver-crotchet inside a
beat; dotted quaver, semiquaver, quaver needs `values` with all three plus a
retry until each appears (`require`).

### 3.2 `tap-rests-and-ties` (extended)

```ts
interface TapRestsAndTiesParams {
  time: TimeSignature;                  // now gradeTimeSchema
  values: Duration[];
  rests?: Duration[];                   // compound time may include the dotted crotchet rest
  ties?: boolean;
  bars: number;
  bpm: number;                          // compound: 50 to 66 (ruling 16)
  showNotation?: boolean;
  listenFirst?: boolean;
}
```

Validation, added: a dotted rest is allowed only in compound time and only
the dotted crotchet rest (a silent beat); ruling 5 keeps dotted rests out of
simple time. Rng calls, construction, prompts: unchanged. The grouping check
rejects a crotchet rest on the last two quavers of a beat (ruling 4, B1).

### 3.3 `complete-the-bar` (extended)

Serves, adding: `rhythm.time.minim-beat`, `rhythm.time.quaver-beat`,
`rhythm.time.compound`, `rhythm.grouping.minim-and-quaver-beats`,
`rhythm.grouping.compound` (the payload has `checkGrouping: true`, so a
finished bar that is grouped badly is marked wrong).

`time` becomes `gradeTimeSchema`. Validation, added: `values` must be able
to fill a bar of `time` (a test build of 50 tries succeeds), because the
default pool (crotchet, minim, semibreve) cannot fill 3/8 or 6/8. Missing
rests in compound time may be dotted crotchet rests. Rng calls and the
single-answer argument are unchanged: the palette has one symbol of each
length.

### 3.4 `spot-the-bar` (extended)

Serves, adding: `rhythm.time.minim-beat`, `rhythm.time.quaver-beat`,
`rhythm.time.compound`. `time` becomes `gradeTimeSchema`; everything else is
unchanged. The explanation's lengths use `beats(len, time)`, so in 9/8 it
reads "`[[bar|Bar]]` 2 has 10 `[[quaver|quavers]]`: ... That is 1
`[[quaver|quaver]]` too many." (B5's helper decides the words; the generator
only passes the time).

### 3.5 `place-bar-lines` (extended)

`time` becomes `gradeTimeSchema`. With `melody: 'tune'` the tune is the
stepwise C major tune as today. Validation, added: `values` must fill a bar
(as 3.3). The attempt bounds (4 to 12 events) stay; for 3/8 with
semiquavers a 3-bar passage can exceed 12 events, so the bound is checked,
and the retry handles it. Rng calls unchanged.

## 4. Rhythm generators: values and grouping (task C1b)

C1b owns the folders `count-beats`, `fix-beaming`, `choose-note-value`,
`match-note-values`, `order-note-values`, and creates `rewrite-values`. It
reads `shared/bars.ts` and never edits it. Needs B1 and B5.

**Short lengths.** `checkPool` gains an option `{ eighths: true }` that
also accepts lengths that are a whole number of **eighth** beats
(demisemiquaver 1/32, dotted semiquaver 3/32; engine-checked). The three
note-value generators pass it; nothing else does. Relaxing validation never
changes the output of params that were valid before.

**Writing a demisemiquaver's length.** B5's `beats()` writes ⅛ beat as "1
`[[demisemiquaver|demisemiquaver]]`", which would make a reason circular
("lasts 1 demisemiquaver, so it is the demisemiquaver"). So whenever the
pool holds an eighth-beat value, these generators write **every** length in
that question as a count of demisemiquavers, with a helper `demis(len)`:
"as long as 4 `[[demisemiquaver|demisemiquavers]]`", singular for 1. Pools
without one keep today's text.

### 4.1 `count-beats` (extended)

Serves, adding: `rhythm.time.minim-beat`, `rhythm.time.quaver-beat`,
`rhythm.time.compound`, `rhythm.time.classify`,
`rhythm.note-values.demisemiquaver`.

```ts
interface CountBeatsParams {
  ask?: 'dotted' | 'tie' | 'exchange' | 'fits' | 'meaning' | 'metre';   // new ask 'metre'
  values?: Duration[];
  /** fits, meaning: 2 or 3 Grade 1-3 signatures. metre: 1 to 10. Default 2/4, 3/4, 4/4. */
  times?: TimeSignature[];
  options?: number;
  showBar?: boolean;
}
```

Validation, changed only by widening:

- `fits` and `meaning` accept any `gradeTimeSchema` signature. `fits` needs
  every bar **length** different (`rhythm.barLength`), not only the top
  numbers, so 3/4 and 6/8 (both 3/4 of a semibreve) cannot be offered
  together; a list of x/4 signatures passes exactly as today. `fits`
  without `showBar` lists the notes in words, so semiquavers stay refused
  there; with `showBar` they are allowed.
- `exchange` accepts a dotted `big` value and eighth-beat values (the Grade 3
  paper's "how many demisemiquavers in a dotted quaver": engine, 3/16 ÷
  1/32 = 6). The ratio stays 2 to 8; `small` is plain.

**`fits` and `meaning` with the new signatures.** Draws are unchanged.
Text: when every entry of `times` is x/4, every word is today's. Otherwise:

- `fits` reason: `{t} has {describeBeat(t)}, but these notes last
  {beats(total, t)}.` (the "2 + 1 + 1" sum is left out because the units
  differ between options). `describeBeat` takes the terminology the
  generator receives.
- `meaning`, `top`, simple time: today's prompt and options, with the count
  unit named: options `beats(top beats, t)` ("3 `[[minim|minim]]` beats").
  The bottom-number distractor stays first.
- `meaning`, `top`, compound time: prompt `In {t}, how many beats are in each
  {bar}?` Correct: the number of dotted crotchet beats (`beatInfo(t).
  beatsPerBar`, as "2 beats"). Wrong in order: the top number ("6 beats"),
  the top number ÷ 2, beats + 1. Reason for the top number: `{t} has {top}
  {quavers} in each {bar}, but they are felt in threes: {describeBeat(t)}.`
  Others: `{t} has {describeBeat(t)}, so each {bar} has {n} beats.`
- `meaning`, `bottom`, simple time with a bottom 2 or 8: prompt `In {t},
  what does the bottom number {u} tell you?`; correct `Each beat is the {N}`
  for the minim (2) or quaver (8); wrong in order: crotchet, minim or quaver
  (whichever is not correct), semibreve. Reasons as today with the number
  from `1 / durationLength`.
- `meaning`, `bottom`, compound time: correct `The {bar} is counted in
  {quaver plural}`; wrong in order: `Each beat is the {quaver}` (the simple
  time reading), `Each beat is the {crotchet}`, `There are 8 beats in each
  {bar}`. Reasons: first `In compound time the beat is a dotted {crotchet},
  three {quavers} long. The 8 tells you the {bar} is counted in {quavers}.`;
  the others `The 8 stands for the {quaver}: {t} is counted in {quavers},
  three in each dotted {crotchet} beat.`

**`metre` (new).** (1) `time = rng.pick(times)`; (2) final shuffle. Prompt:
`What kind of time is {t}?` Correct: `rhythm.metreName(time)` with a capital
("Compound duple"). Wrong in order: the same kind with the other two counts
(duple, triple, quadruple, in that order, skipping its own), then the other
kind with the same count. Engine check: 6/8 compound duple, 9/8 compound
triple, 12/8 compound quadruple, 2/2 simple duple, 3/8 simple triple. Reason:
`{O} would have {two|three|four} beats in a {bar}{, each split into three}.
{t} has {describeBeat(t)}.` (the clause in braces for compound options).

### 4.2 `fix-beaming` (extended)

Serves, adding: `rhythm.grouping.minim-and-quaver-beats`,
`rhythm.grouping.compound`.

- `ALLOWED_TIMES` gains 2/2, 3/2, 4/2, 3/8, 9/8, 12/8.
- Default `values` for the new times: minim beats crotchet, quaver, minim;
  3/8 quaver, semiquaver, crotchet; 9/8 and 12/8 as 6/8 (dotted crotchet,
  quaver, crotchet). Old times keep today's defaults.
- Acceptance: today a bar needs at least four quavers. For the **new**
  times it needs at least four beamable notes (quavers or shorter), because
  3/8 holds only three quavers. Old times keep the quaver rule.
- `middle` stays 4/4 only (in 4/2 and 12/8 the middle is a beat boundary,
  which `beat` already covers).
- The standard beaming is `rhythm.beamGroups` after B1, so semiquavers in
  2/2 are beamed one group per crotchet (ruling 3). Engine today still beams
  eight semiquavers in 2/2 as one group: **C1b must not merge before B1**.
- Prompt: for a bar with no quavers (3/8 semiquavers) `Beam the
  [[semiquaver|semiquavers]] correctly: tap between notes to join or split.`
  Otherwise today's.

Rng calls unchanged.

### 4.3 `choose-note-value` (extended)

Serves, adding: `rhythm.note-values.breve`,
`rhythm.note-values.demisemiquaver`.

- `values` may include the breve (8 crotchet beats; `checkPool` already
  allows it) and, with `{ eighths: true }`, the demisemiquaver and the dotted
  semiquaver. `question: 'beats'` still refuses eighth-beat values (the
  answer would read "lasts 1 demisemiquaver").
- `time` becomes `gradeTimeSchema` and now sets the beat wording of `beats`
  and every reason (`beats(len, time)`); default 4/4 gives today's text.
- **`whole-bar` in 4/2: the correct rest is the breve rest** (owner: "a
  whole silent bar is a semibreve rest in any time signature, breve rest in
  4/2"; engine `isWholeBarRest` picks the breve for 4/2). In every other
  signature it stays the semibreve rest. Distractors as today plus, for
  4/2, the semibreve rest first. Reasons for 4/2: `A {O} lasts only {bO},
  but this {bar} has {bB}. Silence for a whole {bar} of 4/2 is the
  {breve rest}.` Today `whole-bar` with 4/2 would wrongly give the semibreve
  rest; no content uses it (checked), so the fix changes no existing lesson.
- With an eighth-beat pool, reasons use `demis()`: `name`: `That symbol is
  as long as {k} {demisemiquavers}, so it is the {O}. The {C} is as long as
  {j}.` `longer`, `shorter`: the same counts.

Rng calls unchanged.

### 4.4 `match-note-values` (extended)

```ts
interface MatchNoteValuesParams {
  kind?: 'note' | 'rest';
  values?: Duration[];                  // may include breve; eighth-beat values with match 'name' or 'count'
  match?: 'beats' | 'name' | 'count';   // new 'count'
  /** New, `count` only: the unit the lengths are counted in. Shorter than every value, plain. */
  unit?: Duration;
  /** New, `beats` only: the time whose beat is counted. Default 4/4. */
  time?: TimeSignature;
}
```

`count`: the right items read `{k} {unit plural}` ("6
`[[demisemiquaver|demisemiquavers]]`"), every `k` a whole number from 2 to
16 (validation); the left reason `The {N} lasts as long as {k} {unit plural}.`
Engine: semiquaver 2, quaver 4, dotted quaver 6 demisemiquavers. Rng calls
unchanged.

### 4.5 `order-note-values` (extended)

`values` may include the breve and eighth-beat values. With an eighth-beat
value the reason lists names only: `Shortest to longest: {N}, {N}, {N}.`
(lengths would read circularly). Rng calls unchanged.

### 4.6 `rewrite-values` (new)

Serves: `rhythm.time.rewrite-values`. Type: `multiple-choice`. Grade 2
paper: "rewrite a bar in notes of half the value"; Grade 3 "twice the
value".

```ts
interface RewriteValuesParams {
  /** Default 'half'. */
  direction?: 'half' | 'double';
  /** 'rhythm': choose the rewritten bar. 'time': choose its time signature. Default 'rhythm'. */
  ask?: 'rhythm' | 'time';
  /** Source signatures to draw from. Default every source the direction allows. */
  times?: TimeSignature[];
  /** Pool for the source bar, plain values. Default crotchet, quaver, minim, dotted crotchet. */
  values?: Duration[];
  options?: number;                     // 2 to 4, default 3
}
```

**Pairs (owner ruling 17 only).** `half`: 2/2 → 2/4, 3/2 → 3/4, 4/2 → 4/4,
3/4 → 3/8. `double`: the reverse (2/4 → 2/2, 3/4 → 3/2, 4/4 → 4/2, 3/8 →
3/4). Validation: every entry of `times` is a source of the direction; the
source bar's values halved (or doubled) must each be a value the stave can
draw (no shorter than a demisemiquaver, no longer than a breve).

**Rng calls.** (1) `source = rng.pick(times)`; (2) the source bar with
`buildBars` (one bar; retried up to 50 times until it has 3 to 6 notes,
no grouping problem, and its rewritten bar has no grouping problem in the
new signature); (3) `ask: 'rhythm'` only: nothing more is drawn, the wrong
options are fixed (below); (4) final shuffle.

The rewritten bar: every duration with the next shorter (half) or longer
(double) note value, same dots (engine `durationLength` checks the length
is exactly half or double). Exhibit: the source bar (B4, treble, C major).
Pitches are all B4.

**`ask: 'rhythm'`.** Options are passage faces in the new signature,
drawn with it. Wrong options, in order, each a full and well-grouped bar
different from the correct one:

| # | Wrong bar | Reason |
| --- | --- | --- |
| 1 | the correct bar with the first two neighbouring **different** values swapped | `That {bar} has the right notes in the wrong order: the {X} and the {Y} are swapped.` |
| 2 | the correct bar with its longest note split into two notes of half its value | `That {bar} splits the {X} into two {Y plural}. Each note should be rewritten as one note of {half\|twice} its value.` |
| 3 | the correct bar with the first two neighbouring equal notes merged into one of double value | `That {bar} joins two {Y plural} into one {X}. Each note should be rewritten as one note of {half\|twice} its value.` |

A candidate that is not a full bar, not well grouped, or equal to another is
skipped (#2 and #3 keep the bar full by construction; the grouping check may
still remove them).

Prompt: `Which {bar} is this rhythm in notes of {half|twice} the value?`

**`ask: 'time'`.** The exhibit is the **rewritten** bar drawn with
`hideTime: true` (the time signature is the answer); options are text
signatures. Correct: the paired signature. Wrong in order: (a) the source
signature (`{t} is the old time signature. Notes of {half|twice} the value
need a beat of {half|twice} the value too: {new}.`); (b) the other
direction's pair of the source, when it exists (`{t} {doubles|halves} the
beat, the opposite way. {new} is right.`); (c) the correct top number over
the wrong bottom number (`{top}/{2u}` for half, `{top}/{u/2}` for double,
skipping a bottom of 1 or 32): `{t} would hold only half\|twice the new
{bar}. The top number stays {top}: {new}.` (d) for a correct 2/4 only, 4/8
(ruling 14: 4/8 appears only as a wrong answer): `4/8 does fit four quavers,
but halving 2/2 keeps two beats in a {bar}: 2/4.`

Prompt: `This {bar} is a {source} {bar} rewritten in notes of {half|twice}
the value. Which time signature does it need?` (19 words.)

## 5. Pitch generators (task C2)

C2 owns `name-note-on-stave`, `play-written-note`, `same-note-other-clef`,
and creates `choose-clef` and `octave-transpose`. Needs B5 (NOS identify
positions −6 to 14 and the new `where()` texts); the `place-notes` modes
need B6.

**Range (owner ruling 19).** Grade 3 questions go up to three ledger lines:
stave positions −6 to 14. Engine check: treble −6 is F3 and 14 is E6; bass
−6 is A1 and 14 is G4. Two ledger lines (−4 to 12) are treble A3 to C6 and
bass C2 to E4.

### 5.1 `name-note-on-stave` and 5.2 `play-written-note` (extended)

Serves, adding: `pitch.treble.two-ledger`, `pitch.bass.two-ledger`,
`pitch.treble.many-ledger`, `pitch.bass.many-ledger`.

The only change: `low` and `high` may lie at positions −6 to 14 (today −4
to 12). Nothing else. Old params draw exactly as before (the candidate list
for an old `low`/`high` is the same). `play-written-note` keeps `octaves:
1 | 2`; its keyboard starts on C of the note's octave (minus `shift`), so a
note on the third ledger line is always on the keyboard.

Which skill a question serves is the lesson's choice: positions −4 to 12
for the `two-ledger` skills, beyond for `many-ledger`.

### 5.3 `same-note-other-clef` (extended)

Serves, adding: `pitch.clefs.compare`.

```ts
interface SameNoteOtherClefParams {
  from?: 'treble' | 'bass' | 'either';          // default 'either'
  options?: number;                              // 2 to 4, default 3
  /** New. Default 'same' (today's question). */
  ask?: 'same' | 'higher' | 'write';
  /** New. Notes both clefs can show. Default 'two-ledger' (today: A3 to E4). */
  range?: 'two-ledger' | 'three-ledger';
  /** New, write only: how many notes to rewrite, 1 to 4. Default 1. */
  notes?: number;
}
```

**Ranges.** `two-ledger`: today's `SHARED_NOTES`, A3 B3 C4 D4 E4.
`three-ledger`: the naturals within −6 to 14 in both clefs, engine-checked:
F3 G3 A3 B3 C4 D4 E4 F4 G4 (treble −6 to 2, bass 6 to 14). Wrong options
are kept within the same range.

**`ask: 'same'`.** Today's draws and options, from the chosen range.

**`ask: 'higher'`** (`g2-pitch-02`: "true or false: this note sounds higher
than that one"). Rng calls: (1) `t = rng.pick(treble naturals in range)`,
(2) `b = rng.pick(bass naturals in range, without t's pitch)`, (3) final
shuffle. Ranges for this ask: `two-ledger` treble A3 to C6 and bass C2 to
E4 (positions −4 to 12); `three-ledger` −6 to 14. Options: two passage
faces, the treble note and the bass note (semibreve, C major), and with
`options: 3` a text option `They are the same note` (never correct, since
call 2 excludes the same pitch). Prompt: `Which of these notes sounds
higher?` Reasons: `That note is {N}, {where} of the {clef} {stave}. The
other is {N2}, which is higher.`; for "same": `They are different notes:
{N1} in {clef1} clef and {N2} in {clef2} clef.` Draws favour the useful
cases on their own: half the bass range is written higher on its stave than
the treble note is on its own.

**`ask: 'write'`** returns `place-notes` (question-payloads 2.14). Rng
calls: (1) `from` (as today, `either` only); (2) one `rng.pick(range)` per
note (`notes` of them; neighbours may repeat). `source`: the notes in
`from`, crotchets in one bar of `notes`/4 (1 note: a semibreve in 4/4; 2: two
minims; 3: 3/4 crotchets; 4: 4/4 crotchets); `passage`: the same rhythm and
pitches in the other clef; every note a blank with `role` `note {k}` (`the
note` when there is one); `speech: 'positions'` (the skill is reading the
stave, so a screen reader must not speak the answer); `accidentals: false`
(naturals only). Prompt: `Write {this note|these notes} at the same pitch in
the {to} clef.`

### 5.4 `choose-clef` (new)

Serves: `pitch.clefs.choose`. Type: `multiple-choice`, passage faces. Grade
2 paper: "choose the clef that makes a note a given pitch".

```ts
interface ChooseClefParams {
  /** Default 'two-ledger'. */
  range?: 'two-ledger' | 'three-ledger';
}
```

Rng calls: (1) `clef = rng.pick(['treble', 'bass'])` (the right clef);
(2) `pos = rng.pick(positions)` (−4 to 12, or −6 to 14); no final shuffle:
the options are always treble, then bass. Options: the note at stave
position `pos` in treble clef and in bass clef (semibreve, C major). The
two notes always have different letters (the clefs are two letters apart:
treble bottom line E4, bass bottom line G2), so the letter name is enough.
Prompt: `Which stave shows the note {L}?` with `{L}` =
`pitch.pitchAtStavePosition(pos, clef).letter`. Reason for the wrong stave:
`With a {O} clef, the note {where(pos)} is {N}, not {L}. The {C} clef makes
it {L}.`

### 5.5 `octave-transpose` (new)

Serves: `pitch.transpose.octave`. Types: `multiple-choice` (passage options)
or `place-notes` (`answer: 'write'`, after B6).

```ts
interface OctaveTransposeParams {
  /** The clef of the given melody. Default 'treble' (rewritten an octave lower in bass). */
  from?: 'treble' | 'bass' | 'either';
  /** Default 'choose'. */
  answer?: 'choose' | 'write';
  /** Owner ruling 18: same-clef octaves are practice only, never in the mock. Default false. */
  sameClef?: boolean;
  /** The key of the melody. Default C major. */
  keys?: KeySpec[];
  /** Rhythm pool. Default crotchet, minim. */
  values?: Duration[];
  bars?: number;                       // 1 or 2, default 2
  options?: number;                    // choose only, 2 to 4, default 3
}
```

**Direction.** From treble: an octave lower in bass clef; from bass: an
octave higher in treble clef (`pitch.transpose(p, perfect 8th, dir)`).
Engine check: G4 down a perfect 8th is G3; G4 is treble position 2 and G3
is bass position 7. An octave lower in bass is the treble position + 5 (C4
−2 → C3 3, C5 5 → C4 10). With `sameClef`, the melody moves an octave in its
own clef (treble down, bass up).

**Melody.** 4/4, `bars` bars from `buildBars(values)`, pitches a stepwise
tune in the key: start step `rng.pick([0, 2, 4])` above the tonic, then one
`rng.pick([-1, 1])` per note, using `pitch.scale(key.tonic, 'major' or
'harmonic-minor', octave)` notes as `melody-key` does (2.1.3). The source
octave is chosen so that **both** versions stay within −4 to 12 (treble
source positions −4 to 7 give bass 1 to 12; checked); a step that would
leave the window goes the other way.

**Rng calls.** (1) `from` (only `either`); (2) `spec = rng.pick(keys)`;
(3) the rhythm (`buildBars`: one pick per note, retried as today); (4) the
tune (start, then steps); (5) `choose` only: `i = rng.pick(note indexes)`
and (6) `rng.pick([-1, 1])` for the one-wrong-note distractor; (7) `choose`
only: final shuffle.

**`choose`.** Exhibit: the melody in `from`. Options: passages in the target
clef with the same rhythm. Wrong, in order:

| # | Wrong option | Reason |
| --- | --- | --- |
| 1 | the same pitches (no octave change), when within −6 to 14 | `That is the same pitch in the {to} clef, not an octave {lower\|higher}.` |
| 2 | the same stave positions in the target clef (the clef ignored) | `Those notes sit where the given notes sit, but the {to} clef gives them new names: the first note is {N}, not {N0}.` |
| 3 | the right answer with note `i` moved one step (calls 5 and 6) | `Note {i+1} is {N}, not {N0}: every note must move by exactly an octave.` |
| 4 | two octaves away, when within −6 to 14 | `Those notes are two octaves {lower\|higher}. Move each note by one octave.` |

Prompt: `Which {stave} shows this melody an octave {lower|higher} in the {to}
clef?` (`stave` linked).

**`write`** (B6): `source` = the melody in `from`; `passage` = the answer
in the target clef; every note a blank with `role` `note {k}`; `speech:
'positions'`; `accidentals` true unless the key is C major. Prompt:
`{Transpose} this melody an octave {lower|higher}, writing it in the {to}
clef.` (`[[transpose|Transpose]]`).

## 6. Interval, triad and scale-writing generators (task C4)

C4 owns `interval-by-number`, `interval-place`, and creates
`interval-quality`, `interval-write`, `triad-complete`, `scale-complete`. It
uses C3's shared key params, and B6 for the three `place-notes` generators.

**Minor-key intervals (owner rulings 10 and 11).** The key is always named.
When an interval is named by **number** in a minor key, the 6th and 7th may
be either form; where the learner **writes** such a note, both are accepted
(`alsoAccept`). When the question names the **form** ("in A harmonic
minor"), only that form is right. When an interval is named by **type**
("a minor 6th"), the type decides the note, so there is one answer.

Engine-checked intervals above the tonic (harmonic form unless stated):

| Key | 2nd | 3rd | 4th | 5th | 6th | 7th | 8th |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F♯ minor | G♯ major | A minor | B perfect | C♯ perfect | D minor (melodic: D♯ major) | E♯ major (natural: E minor) | F♯ perfect |
| C♯ minor | D♯ major | E minor | F♯ perfect | G♯ perfect | A minor (melodic: A♯ major) | B♯ major (natural: B minor) | C♯ perfect |
| G minor | A major | B♭ minor | C perfect | D perfect | E♭ minor (melodic: E major) | F♯ major (natural: F minor) | G perfect |
| B♭ major | C major | D major | E♭ perfect | F perfect | G major | A major | B♭ perfect |
| A♭ major | B♭ major | C major | D♭ perfect | E♭ perfect | F major | G major | A♭ perfect |

(`pitch.intervalName` calls the unison "perfect 1st"; no question here asks
for one.) Semitones: minor/major 2nd 1/2, 3rd 3/4, 6th 8/9, 7th 10/11;
perfect 4th 5, 5th 7, 8th 12.

### 6.1 `interval-by-number` (extended)

`keys: KeySpec[]`; new `forms?: MinorForm[]` (default `['harmonic']`).
Rng calls: (1) key; (2) `n`; (3) **only for a minor key**: `form =
rng.pick(forms)`; (4) final shuffle. The upper note is note n of
`pitch.scale(key.tonic, scaleType(key, form), octave)`; `octave` today's
rule (4 treble, 3 bass) for letters, `tonicOctave` for key objects. The
reason's "Counting {tonic} as 1" uses `displayPitchClass(key.tonic)` (B♭,
F♯) for key objects and the letter for letters (identical for naturals).
Prompt unchanged (the key signature is in the exhibit; a minor key adds
nothing because the number does not depend on the form).

### 6.2 `interval-place` (extended)

`keys: KeySpec[]`; new `forms?: MinorForm[]` (default `['harmonic']`).
Rng calls: (1) key; (2) `n`; (3) only for a minor key: `form`. Target:
`degreeIn(key, form, n)`. For a minor key the prompt names the form (ruling
10: the note is asked for, so the form is named): `In {tonic} {formLink}
minor, put the note that is a {n}th above the key note, {tonic}, on the
{stave}.` `accidentals` is true when the key has a signature **or** the
target's accidental differs from the signature's (a raised 7th in A minor
needs a sharp). The 8th stays excluded: NOS still shows no tonic (backlog
10). Writing above a **shown** tonic, and the octave, are `interval-write`'s
job (6.4), so NOS is not extended (judgement call; section 8).

### 6.3 `interval-quality` (new)

Serves: `intervals.quality.perfect`, `intervals.quality.major-minor`. Type:
`multiple-choice`, text faces; exhibit as `interval-by-number` (key
signature, two minims: tonic, upper note).

```ts
interface IntervalQualityParams {
  keys?: KeySpec[];                       // default C, G, D, F
  numbers?: number[];                     // 2 to 8, default 2 to 8
  forms?: MinorForm[];                    // minor keys, default ['harmonic', 'natural', 'melodic']
  clef?: 'treble' | 'bass';
  /** 'type': perfect, major or minor. 'full': type and number. Default 'type'. */
  ask?: 'type' | 'full';
  options?: number;                       // full only, 2 to 4, default 3
}
```

Rng calls: (1) key; (2) `n`; (3) only for a minor key: `form`; (4) `full`
only: final shuffle. The quality is `pitch.intervalBetween(tonic,
upper).quality`.

`type`: options `Perfect`, `Major`, `Minor` in that fixed order (no
shuffle), each linked (`[[perfect-interval|Perfect]]` ...). Prompt: `What
type of {n}th is this?` (the number is given; the type is the question, as
the paper's "circle the type"). Reasons: chose perfect for a 2nd, 3rd, 6th
or 7th: `Only 4ths, 5ths and 8ths can be perfect. This {n}th is {X}, {s}
{semitones} above {tonic}, which makes it {quality}.`; chose major or minor
for a perfect interval: `4ths, 5ths and 8ths are never major or minor. {X}
is a perfect {n}th above {tonic}.`; the other of major/minor: `{X} is {s}
{semitones} above {tonic}. A {major|minor} {n}th would be {s'}, so this is
a {quality} {n}th.`

`full`: prompt `Name this interval.` Correct `{Quality} {n}th`. Wrong in
order: same number, other of major/minor (2, 3, 6, 7 only); the note's
interval one number up and one number down **as written in the key**
(`n ± 1`, within 2 to 8, with their real qualities); for a minor key, the
same number in another form when it differs. Reasons: `{O} would be {s'}
{semitones} above {tonic}. This note, {X}, is {s} above: a {right}.`

### 6.4 `interval-write` (new, after B6)

Serves: `intervals.number.write`, `intervals.quality.write`. Type:
`place-notes`.

```ts
interface IntervalWriteParams {
  keys?: KeySpec[];                       // default C, G, D, F
  /** 'number' (Grade 2) or 'quality' (Grade 3). Default 'number'. */
  by?: 'number' | 'quality';
  numbers?: number[];                     // 2 to 8, default 2 to 8
  forms?: MinorForm[];                    // quality in a minor key: which forms' 6ths and 7ths may be asked. Default all three
  clef?: 'treble' | 'bass';
  /** 'melodic': tonic then the upper note; 'harmonic': both as one chord. Default 'melodic'. */
  shape?: 'melodic' | 'harmonic';
  /** Key signature drawn, or C major with accidentals. Default 'key'. */
  signature?: 'key' | 'accidentals';
}
```

Rng calls: (1) key; (2) `n`; (3) **only for a minor key with `by:
'quality'` and n = 6 or 7**: `form = rng.pick(forms)` (it decides which
quality is asked: in F♯ minor a minor or major 6th, a major or minor 7th).

Passage: the tonic in `tonicOctave` (treble octave 4) and the upper note
above it within the octave (n = 8 is the tonic an octave up: the tonic is
shown, so the octave is checked), as two minims (melodic) or one semibreve
chord (harmonic, blank `head: 1`). Model: by number, note n of the harmonic
(minor) or major scale; by quality, `pitch.transpose(tonic, interval, 'up')`.

`alsoAccept`: by number in a minor key, n = 6 or 7: the other forms' notes
(ruling 11), for example a 7th above A in A minor accepts G♯ (model) and G;
a 6th above F♯ accepts D and D♯. None by quality.

Role: `a {n}th above {tonic}` / `a {quality} {n}th above {tonic}` (at most 8
words). `why` when the model's accidental differs from the written key
signature's: `The key signature does not give {X}: write a {sharp|flat|natural}.`
Prompt: `In {key}, write the note a {n}th above the tonic.` / `In {key}, write
the note a {quality} {n}th above the tonic.` Engine check: in F♯ minor a
minor 6th above F♯4 is D5 and a major 7th is E♯5.

### 6.5 `triad-complete` (new, after B6)

Serves: `harmony.tonic-triad.build`, `harmony.tonic-triad.minor`. Type:
`place-notes`.

```ts
interface TriadCompleteParams {
  keys?: KeySpec[];                       // default C, G, D, F
  /** Which note(s) are blank. Default ['third', 'fifth']. The root is always shown (Grade 3 paper: "tonic at the bottom"). */
  missing?: ('third' | 'fifth' | 'both')[];
  clef?: 'treble' | 'bass';
  /** Default 'accidentals' (no key signature, as the Grade 2 paper's "with accidentals"). */
  signature?: 'key' | 'accidentals';
}
```

Rng calls: (1) key; (2) `which = rng.pick(missing)`. Passage: one 4/4 bar,
one semibreve chord `pitch.triadPitches({ root: key.tonic, quality:
key.mode, inversion: 0 }, octave)` (octave 4 treble, `tonicOctave` bass);
blanks `head: 1` (third), `head: 2` (fifth), or both. Roles: `the 3rd of the
triad`, `the 5th of the triad`. `why` for the 3rd: `{key} is {major|minor},
so its 3rd is {X}.`; for the 5th: `The 5th is a perfect 5th above {tonic}:
{X}.` Prompt: `Add the missing {note|notes} to make the tonic {triad} of
{key}.` Engine check: E♭ major E♭4 G4 B♭4; B minor B4 D5 F♯5; F minor F4 A♭4
C5; C♯ minor C♯4 E4 G♯4; E major in bass, octave 3, E3 G♯3 B3 at positions
5, 7, 9.

### 6.6 `scale-complete` (new, after B6)

Serves: `scales-keys.major.a|b-flat|e-flat|e|a-flat`,
`scales-keys.minor.harmonic`, `scales-keys.minor.melodic` (and the Grade 1
major skills if a lesson uses those keys). Type: `place-notes`.

```ts
interface ScaleCompleteParams {
  keys?: KeySpec[];                        // default C, G, D, F
  forms?: MinorForm[];                     // default ['harmonic']
  direction?: 'up' | 'down' | 'either';    // default 'up'
  signature?: 'key' | 'accidentals';       // default 'key' (ruling 12: either)
  clef?: 'treble' | 'bass';
  /** A number 1 to 6: that many notes blank, never the tonics. 'raised': the raised 6th/7th of a minor key. Default 2. */
  blanks?: number | 'raised';
}
```

Validation: `'raised'` needs every key minor and every form `harmonic` or
`melodic` (the natural minor has no raised note; melodic going down has
none either, so `'raised'` with `direction` `'down'` or `'either'` is
refused).

Rng calls: (1) key; (2) minor only: `form`; (3) `either` only: direction;
(4) a number: `rng.shuffle([1, 2, 3, 4, 5, 6])`, the first `blanks` indexes,
sorted. `'raised'` draws nothing more.

Passage: as `spot-scale-note` (two 4/4 bars of crotchets, the octave rule of
2.2, key signature or C major). Roles: `note {d}` where d is the degree
(going down the first note is note 8), for example `note 7`. `why`: a raised
note `The harmonic minor raises the 7th note.` / `The melodic minor raises
the 6th and 7th going up.`; a note whose sign comes from the signature, with
`signature: 'accidentals'`: `{key} has {desc}.` (desc as Grade 1). Prompt:
`Complete the scale of {label}, going {up|down}.` The payload example in
question-payloads 2.14 (A harmonic minor, 3rd and 7th blank) is what this
generator gives for A minor with those two indexes.

## 7. Tests (every generator)

As section 4 of the Grade 1 doc (`shared/test-kit.ts`, 500 seeds per param
set, both terminologies), plus:

1. **The pin test** of 0.1 for every extended generator: a JSON snapshot of
   every Grade 1 quick-reference example and every generated question in
   `content/lessons/1/**` and `content/mocks/grade-1.json`, seeds 0 to 49,
   `uk` and `us`, recorded **before** the change and compared after.
2. **Rng order tests** with a scripted `Rng` (as `tap-note-values`'s test
   does) for each new path: the calls listed in the spec and no others.
3. **Music tables by hand**, not computed by the code under test: for each
   new key, the scale, triad and degree the generator writes, compared with
   the engine-checked values in this document (section 9); for each new
   time signature, one bar and its `beats()` wording.
4. **Mixed types** (`spot-scale-note` with `wrongNotes: 2`,
   `same-note-other-clef` with `ask: 'write'`, `octave-transpose` with
   `answer: 'write'`): the type returned matches the param, and the payload
   validates against that type's schema.
5. **US text**: no UK term outside a link in `us` output, as today. The new
   words to check are breve, demisemiquaver, minim beat, quaver beat,
   semitone(s) inside "three semitones".
6. For `place-notes` generators: `blankResults` marks the model answer and
   every `alsoAccept` right, and each blank's role is at most 8 words.

## 8. Open musical questions (not ruled; nothing above invents an answer)

1. **Natural minor skill and lesson.** Ruling 8 includes the natural minor,
   but there is no skill id for it (Appendix A has `minor.harmonic` and
   `minor.melodic`) and the lesson map has no natural minor lesson. The
   generators support `forms: ["natural"]`. Should we add
   `scales-keys.minor.natural`, and which lesson teaches it?
2. **"Three semitones" for US learners.** Ruling 9 renamed the gap; ruling
   20's US form was for "tone and a half" ("step and a half"). This doc
   writes `three [[semitone|semitones]]`, so US learners see "three half
   steps". Is that the wording you want?
3. **Which form is a minor key's default?** Wherever a generator takes
   `forms`, the default is harmonic (ABRSM's Grade 2 form). With natural
   minor now taught, should any default include it? (Defaults cannot
   change once lessons use them.)
4. **Degree questions in melodic minor.** `key-facts` asks "In A melodic
   minor going up, which note is note 6?" Is the "going up" form the one to
   ask, or should melodic minor be left out of degree questions?
5. **Accidentals needed: one per letter per bar.** `needs-accidental`
   never writes the same letter twice in a bar when it needs a sign, so the
   accidental bar rule never decides the answer. Is that right, or should
   Grade 3 questions test the bar rule too (a second F♯ in a bar needing no
   sign)?
6. **Listening hints.** The reasons for `major-or-minor-by-ear` (`perfect`)
   use "an octave sounds like the same note, higher", "a perfect 5th sounds
   open and wide", "a perfect 4th sounds open but closer". Are these the
   words you use with classes?
7. **Melody contours.** `melody-key` and `major-or-minor-by-ear` (`melody`)
   use four original seven-note shapes (2.1.3). Please check they sound like
   music to you, or give four of your own.
8. **`interval-place` and the octave.** The plan suggested letting the
   note-on-stave question show the tonic so an 8th can be asked. This doc
   leaves NOS alone and asks the 8th in `interval-write` (place-notes),
   which shows the tonic. Fine?
9. **Rewriting bars: the distractors.** `rewrite-values` offers bars with
    two notes swapped, one note split, or two merged. Are those the
    mistakes your pupils make, or would you add one (for example, a dotted
    note losing its dot)?
10. **Bass octave of written scales.** For the new keys in the bass clef,
    scales start in octave 2 for tonics E to B (E2 to B2), so a G minor
    scale runs G2 to G3 rather than G3 to G4. In octave 3, B minor would
    reach B4 at position 16, beyond three ledger lines. Grade 1's letters
    keep octave 3 so existing questions do not move (F major in the bass
    already reaches F4, position 13). Is octave 2 the right place?

Also inherited and still open, from the platform doc section 7: Q3
(unnecessary accidentals in `place-notes`: the design marks the sounding
pitch, so a redundant sharp is right). It affects `interval-write`,
`triad-complete` and `scale-complete`.

## 9. What was engine-checked

On 8 December 2026, two throwaway scripts (not committed) imported
`src/engine/pitch` and `src/engine/rhythm` and printed: key signatures and
relative keys of the nine Grade 2 and 3 major keys; natural, harmonic and
melodic minor scales and their semitone steps, melodic minor going down,
`degree(key, 7)` and the tonic triad for the nine minor keys; scales and
triads of A, B♭, E♭, E and A♭ major; the `relative` distractor lists for
all 18 keys (with `allKeys()` filtering); the four melody contours for all
18 keys in both clefs (stave positions −3 to 11); the `is-tonic-triad`
fault chords for C major, D minor, E major and C♯ minor; keyboard ranges
for black-key tonics; `parsePitch('B#4')` (MIDI 72, the same as C5);
`beatInfo`, `metreName` and `describeBeat` (UK and US) for all ten time
signatures; `countLength` examples; lengths of the breve, demisemiquaver,
dotted values and triplet quaver and crotchet; US names of the breve, breve
rest and demisemiquaver; today's `beamGroups` for semiquavers in 2/2 (one
group, before B1); the 9/8 rest problem message; the naturals within −6 to
14 in both clefs; positions at −6, −4, 12 and 14 in each clef; octave
transposition positions; the intervals above the tonic in F♯, C♯ and G minor
and B♭ and A♭ major in every form; `transpose` for a minor 6th and major 7th
above F♯4; semitone sizes; triads of E♭ major, B minor, F minor and E major
in the bass.

**Not checked by running:** anything a generator will do that does not
exist yet (the outputs are specified, not produced), B1's ruling-3 beaming,
B5's `beats()` wording (quoted from the platform doc), and how the keyboard
exhibit draws `B#4` (the builder of `tone-or-semitone` checks it).
