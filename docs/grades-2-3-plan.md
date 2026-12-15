# Grades 2 and 3: curriculum and build plan

Written 7 December 2026 by the Phase 2 curriculum designer (Claude Opus 5.5) on
branch `claude/p2-curriculum-design`, from `main` as it stood then. Nothing in
the product changes with this document. It is the plan that the Phase 2 build
briefs should be cut from.

Contents: 1 What ABRSM asks for · 2 Unit and lesson map · 3 Gap analysis ·
4 Build tasks · 5 Questions for the owner · Appendix A: new skill ids ·
Appendix B: new glossary entries

**In one paragraph.** Grade 2 is 25 lessons in 8 units and Grade 3 is 26
lessons in 8 units, the same shape as Grade 1 (one idea per lesson, at most six
new terms, one to four skills). The engine can already compute almost
everything both grades need: minor scales in all three forms, relative keys,
interval quality, minor tonic triads, compound metres, beaming and rests in
compound time, triplet lengths, octave transposition, and key signatures up to
seven sharps or flats. It was checked by running it (section 3.1). The gaps are
in the layers above it. Every pitch generator assumes a major key with a
natural-letter tonic. Every rhythm generator except `fix-beaming` refuses
compound time. Triplets cannot be tapped and their brackets are grouped by
counting notes, which is wrong for a crotchet-and-quaver triplet. No question
type lets a learner add notes beside notes already written (completing a scale,
adding the missing note of a triad, writing an interval above a given note).
Several Grade 2 and 3 signs (staccatissimo, strong accent, *fp*, *sf*, *sfz*,
C and ¢, 8va, volta brackets) cannot be drawn or heard. Section 4 orders 38
build tasks. Section 5 asks the owner 20 questions, each with a recommended
answer.

---

## 1. What ABRSM asks for at Grades 2 and 3

### 1.1 Sources and how they were read

The current ABRSM theory syllabus is **"The ABRSM Music Theory Syllabus from
2020"**, Grades 1 to 5. It is unchanged in the qualification specification
dated April 2023 (version 1.2). The exams are online, last 1½ hours, and have
seven sections worth 15, 15, 15, 10, 10, 5 and 5 marks (75 in all). The pass
mark is 50, merit 60 and distinction 65.

| Source (abrsm.org) | Used for |
| --- | --- |
| Syllabus outline, Grades 1 to 5, from 2020: https://www.abrsm.org/sites/default/files/2023-09/music-theory-syllabus-outline-grades-1-5-from-2020.pdf | The topic list for each grade |
| Qualification specification, Music Theory Grades, v1.2, April 2023: https://www.abrsm.org/sites/default/files/2023-09/Music%20Theory%20Qual%20Spec%20April%202023%20[2023%20rebrand].pdf | Time signatures, the Italian term lists for each grade, the signs list, exam format and marks |
| Grade 2 sample paper (2020 syllabus): https://www.abrsm.org/sites/default/files/2023-09/music-theory-grade-2-sample-paper-040621.pdf | What each section actually asks |
| Grade 3 sample paper (2020 syllabus): https://www.abrsm.org/sites/default/files/2023-09/music-theory-grade-3-sample-paper-200825.pdf | The same for Grade 3 |
| Cross-check only (not ABRSM): https://mymusictheory.com/terms-and-symbols/musical-terms-grade-2-abrsm/ | Confirms the Grade 2 term list and that *tenuto* is taught at Grade 2 |

**Limits of this research. Please read before relying on section 1.** The
PDFs could only be read through a summarising web tool, not page by page. That
tool would not quote long passages, and it lost the time-signature and
key-signature symbols from the outline. The **signs** row of the specification
table (page 18) came through flattened, with no grade columns. So I know which
signs appear somewhere between Grades 1 and 5, but not which grade introduces
each one. The sample papers settle some of them (below). The rest are owner
question 1. One more contradiction: the specification's Scales row appeared to
say "harmonic minor only" next to Grade 3, but the outline says Grade 3 has
"both harmonic and melodic" forms. I have followed the outline, because Grade 2
is the grade that is limited to harmonic minor. The owner should check page 18
of the specification against section 1.2 and 1.3 below; it takes five minutes.

### 1.2 Grade 2 (adds to Grade 1)

| Topic | Grade 2 content | Seen in the sample paper as |
| --- | --- | --- |
| Rhythm | Simple time signatures **2/2, 3/2, 4/2 and 3/8** (added to 2/4, 3/4, 4/4), with grouping of notes and rests in them. **Triplets** and triplet groups, including triplet groups with rests. | Choose the time signature (options include C, 3/2 and 4/8); add a missing bar line to five melodies; how many semiquavers in a crotchet; which bar is grouped correctly; are these rests correct; **rewrite a bar in notes of half the value** |
| Pitch | The stave extended to **two ledger lines** above and below, in treble and bass clef. | Name notes; choose the clef that makes a note a given pitch; rewrite notes in the other clef at the same pitch; true or false: this note sounds higher than that one |
| Keys and scales | **Relative** major and minor keys. Construction of the **harmonic minor** scale only. Major keys **A, B♭, E♭** (added to C, G, D, F); minor keys **A, E, D**. | Name the key from its signature; mark notes that need accidentals in a melody; name the key of a melody; true or false about a degree; write E♭ major descending; find the semitone pairs in a scale; cross the two wrong notes in A harmonic minor; complete a D major scale |
| Intervals | Above the tonic, **by number only**, in the Grade 2 keys. | Name the number of each of ten intervals in F major |
| Tonic triads | Root position, in the Grade 2 keys; **degrees by number only**. | True or false: is this the tonic triad of D minor; add the missing note to a triad (with accidentals); name the key of five tonic triads |
| Terms and signs | Italian terms added at Grade 2: *alla marcia, allargando, con moto, con, col, dal segno (D.S.), e, ed, espressivo (espress.), fp, grave, grazioso, largo, lento, ma, meno, meno mosso, molto, non troppo, più, più mosso, poco, poco a poco, presto, ritenuto (riten., rit.), senza, vivace, vivo*. Signs: see 1.4. | Tick the meaning of five terms or signs (*staccatissimo* and *dal segno* appear) |
| Music in context | Questions about a short melody using everything above. | Is bars 1 to 4 in E minor; count the 7th degrees; highest note; softest place; which bar has this rhythm |

Our Grade 1 already teaches four of the Grade 2 words: *lento, dal segno,
poco* and *molto* (`content/glossary/1.json`). Grade 2 revisits them, but they
are not new terms there.

### 1.3 Grade 3 (adds to Grades 1 and 2)

| Topic | Grade 3 content | Seen in the sample paper as |
| --- | --- | --- |
| Rhythm | **Compound time: 6/8, 9/8, 12/8**, with grouping of notes and rests. The **demisemiquaver** and its rest. | Circle time signatures; add missing bar lines; how many demisemiquavers in a dotted quaver; which time signature is 3/8 (among compound and simple); which bar is grouped correctly; are these rests correct; **rewrite a bar in notes of twice the value** |
| Pitch | The stave **beyond two ledger lines**. **Transposing at the octave** between treble and bass clef, in either direction. | Name notes in both clefs; true or false comparing bars; choose the clef for named notes; tick the bar that is the melody an octave lower (and higher) |
| Keys and scales | All major and minor keys with **up to four sharps or flats**; **harmonic and melodic** minor. | Key signatures of F minor and A major; which bars do not need accidentals in a G minor melody; name the key of three melodies; cross two wrong notes in C♯ harmonic minor; notes that complete F melodic minor; correctly written scales (A major, B♭ major, F♯ harmonic minor) |
| Intervals | Above the tonic, **by number and type** (perfect, major, minor) in the Grade 3 keys. | Write the note a named interval above the tonic in F♯ minor (minor 6th, perfect 4th, major 7th, minor 3rd, major 2nd, perfect 8th); circle the type of each interval |
| Tonic triads | Root position, in the Grade 3 keys; degrees by number only. | True or false: is this a tonic triad; add the missing note (tonic at the bottom); name the key of five tonic triads |
| Terms and signs | Italian terms added at Grade 3: *agitato, andantino, animato, ben, con forza, energico, giocoso, leggiero, maestoso, marcato, pesante, prestissimo, prima, primo, risoluto, scherzando, semplice, sempre, sforzando, sforzato (sf, sfz), simile, sostenuto, subito, tranquillo, triste, tristamente*. No French or German until later grades. Signs: see 1.4. | *alla marcia, prestissimo, sempre, allargando, staccatissimo, sforzando, scherzando* appear |
| Music in context | As Grade 2, with Grade 3 content. | Compare altered copies of bar 1; does the tempo stay the same; highest note, dotted quaver, accent |

Only treble and bass clef are used at Grades 2 and 3. Alto and tenor clef come
at Grade 4.

### 1.4 Signs

The specification's signs list for Grades 1 to 5 reads, in order: crescendo,
diminuendo, slur, tie, staccato, accent, pause, metronome marks, repeat marks,
common time, strong accent, semi-staccato, staccatissimo, tenuto, 8va, alla
breve, multiple-bar rests, volta brackets. Grade 1 already covers everything
up to repeat marks. What the sample papers settle:

- **staccatissimo** is asked about at Grade 2, so it is Grade 2 or earlier.
- **C (common time)** is offered as an answer at Grades 2 and 3, so it is
  Grade 2 or earlier. It is not taught in our Grade 1.
- **alla breve (¢)** belongs with 2/2, which arrives at Grade 2.

The grade of the rest (strong accent, semi-staccato, tenuto as a sign, 8va,
multiple-bar rests, volta brackets) is owner question 1. Section 2 places them
provisionally and marks those lessons "pending Q1".

---

## 2. Unit and lesson map

### 2.1 How it follows Grade 1

- Grade 1 has 25 lessons in 6 units of 1 to 5 lessons. Its lessons introduce
  0 to 6 new terms (the guide's limit is six), list 1 to 5 skills and use 0 to
  5 generators each (the terms lessons use none). The units below have the same granularity.
- Unit ids carry on Grade 1's numbering (`rhythm-3` follows Grade 1's
  `rhythm-2`), so a unit URL never looks like a Grade 1 unit. Ids only need to
  be unique within a grade, so this is a choice, not a rule.
- Lesson ids follow the guide: `g2-<strand>-<nn>-<slug>`, where `<nn>` counts
  lessons in that strand within the grade.
- **Why 25 and 26, not 24:** minor keys need their own unit at each grade
  (four lessons at Grade 2, five at Grade 3, with relative keys and the two
  minor forms). The terms lists add 28 words at each grade, which is four
  lessons at six words each plus a lesson of signs. Compound time is four
  lessons on its own. Merging any of these breaks the six-term or one-idea
  rule.
- Every lesson is written as a draft (`"status": "draft"`) and needs the
  owner's review.

### 2.2 Key to the tables

**Question types:** MC `multiple-choice`, MU `match-up`, ORD `ordering`, NOS
`note-on-stave`, KB `play-keyboard`, TAP `tap-rhythm`, EAR `by-ear`, CB
`complete-bar`, SM `spot-mistake`, PBL `place-bar-lines`, FB `fix-beaming`, WKS
`write-key-signature`, FIP `find-in-passage`, **PN `place-notes` (new type,
task B6)**.

**Generators:** a plain name is an existing generator used as it is today.
**(ext)** means an existing generator extended by a build task in section 4.
**(new)** means a new generator. The task that provides it is in brackets,
for example `key-facts` (ext, C3).

**Skills:** prerequisite skills are the ids the lesson assumes. New skills are
**bold**; their descriptions are in Appendix A. Terms: UK term, then the US
form where it differs (Appendix B has every new glossary entry).

### 2.3 Grade 2 (25 lessons)

#### Unit `rhythm-3`: Minim and quaver beats (5 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms (UK / US) |
| --- | --- | --- | --- | --- | --- |
| `g2-rhythm-01-two-two-and-alla-breve` *2/2 and alla breve* | Feel two minim beats in a bar, read 2/2, and know ¢ means 2/2 and C means 4/4. | `rhythm.time.read-signature`, `rhythm.note-values.crotchet-minim` | **`rhythm.time.minim-beat`**, **`rhythm.time.symbols`**, **`rhythm.perform.minim-beat`** | TAP `tap-note-values` (ext, C1a: minim pulse); EAR; MC `count-beats` (ext, C1b: `meaning` in 2/2); CB `complete-the-bar` (ext, C1a); MU (C and ¢) | alla breve / cut time; common time; minim beat (no glossary id: words) |
| `g2-rhythm-02-three-two-and-four-two` *3/2 and 4/2* | Count three and four minim beats, and use the breve rest for a whole silent bar of 4/2. | `rhythm.time.minim-beat`, `rhythm.rests.whole-bar` | `rhythm.time.minim-beat`, **`rhythm.note-values.breve`**, `rhythm.time.complete-bar` | TAP `tap-note-values` (ext); MC `choose-note-value` (ext, C1b: breve); SM `spot-the-bar` (ext, C1a); CB `complete-the-bar` (ext) | breve / double whole note; breve rest / double whole rest (breve note pending Q2) |
| `g2-rhythm-03-three-eight` *3/8: a quaver beat* | Count three quaver beats in a bar and hear how 3/8 differs from 3/4. | `rhythm.note-values.quaver`, `rhythm.perform.triple-time` | **`rhythm.time.quaver-beat`**, `rhythm.perform.triple-time`, `rhythm.time.complete-bar` | TAP `tap-note-values` (ext: 3/8 at a slow quaver pulse); EAR (3/8 or 3/4 at the same speed); CB `complete-the-bar` (ext); PBL `place-bar-lines` (ext, C1a) | none |
| `g2-rhythm-04-grouping-in-new-time-signatures` *Grouping in 2/2, 3/2, 4/2 and 3/8* | Beam and use rests so the minim or quaver beats can be seen. | `rhythm.grouping.beams`, `rhythm.grouping.bar-conventions`, `rhythm.time.minim-beat`, `rhythm.time.quaver-beat` | **`rhythm.grouping.minim-and-quaver-beats`** | FB `fix-beaming` (ext, C1b: 2/2, 3/2, 4/2, 3/8); MC (which rest is right); SM (rests correct or not, authored); CB `complete-the-bar` (ext, `checkGrouping`) | none |
| `g2-rhythm-05-half-the-value` *Same rhythm, half the value* | Rewrite a bar with notes and rests of half the value, and choose the new time signature. | `rhythm.time.minim-beat`, `rhythm.note-values.compare` | **`rhythm.time.rewrite-values`** | MC `rewrite-values` (new, C1b: passage options); EAR (two bars that sound the same at matching speeds); MU `match-note-values` (halves); MC `count-beats` (`exchange`) | none |

#### Unit `rhythm-4`: Triplets (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g2-rhythm-06-triplets` *Triplets* | Fit three quavers into one crotchet beat and tap them evenly. | `rhythm.note-values.quaver`, `rhythm.perform.quaver` | **`rhythm.note-values.triplet`**, **`rhythm.perform.triplet`** | TAP `tap-note-values` (ext, C1a: triplet group as one unit; B5 lets TAP accept tuplets); EAR (straight or triplet); MC; CB (authored, palette of plain values around a written triplet) | triplet |
| `g2-rhythm-07-more-triplets` *Triplet groups and rests* | Read triplets of other values, triplets with a rest in them, and a crotchet-and-quaver triplet. | `rhythm.note-values.triplet` | `rhythm.note-values.triplet`, `rhythm.perform.triplet` | MC (how long is this group); SM (a triplet without its 3, or the wrong length, authored); TAP (authored, quaver triplets only); FIP (find the triplet) | none (pending Q15 on which values) |
| `g2-rhythm-08-which-time-signature` *Which time signature?* | Work out the time signature of a bar in any Grade 2 simple time, and add missing bar lines. | the five lessons above | `rhythm.time.identify`, `rhythm.time.add-bar-lines` | MC `count-beats` (ext, C1b: `fits` with `showBar` across 2/4 to 4/2 and 3/8); PBL `place-bar-lines` (ext); SM `spot-the-bar` (ext) | none |

#### Unit `pitch-2`: Further from the stave (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g2-pitch-01-two-ledger-lines` *Two ledger lines* | Read and write notes up to two ledger lines above and below both staves. | `pitch.treble.ledger`, `pitch.bass.ledger` | **`pitch.treble.two-ledger`**, **`pitch.bass.two-ledger`**, `pitch.keyboard.find-notes` | NOS `name-note-on-stave` (identify and place, positions -4 to 12: works today); KB `play-written-note` (two octaves: works today); ORD (low to high) | none (ledger line exists) |
| `g2-pitch-02-same-pitch-other-clef` *Same note, other clef* | Rewrite a note in the other clef at the same pitch, choose the clef that makes a note a named pitch, and compare notes across clefs. | `pitch.clefs.same-note`, the two skills above | `pitch.clefs.same-note`, **`pitch.clefs.choose`**, **`pitch.clefs.compare`** | MC `same-note-other-clef` (ext, C2: wider range); MC `choose-clef` (new, C2); MC `same-note-other-clef` (ext, C2: `ask: 'higher'`); PN (write it in the other clef, B6 + C2) | none |

#### Unit `scales-2`: More major keys (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g2-scales-keys-01-a-major` *A major* | Build A major, find its three sharps and write its key signature. | `scales-keys.major.pattern`, `scales-keys.signature.write` | **`scales-keys.major.a`**, `scales-keys.signature.read`, `scales-keys.signature.write` | KB `play-scale-or-triad` (works today: A is a natural tonic); WKS `write-key-signature` (works today); SM `spot-scale-note` (works today); MC `key-facts` (works today) | none |
| `g2-scales-keys-02-b-flat-and-e-flat-major` *B♭ major and E♭ major* | Build the two flat keys that start on black keys and write their signatures. | the above | **`scales-keys.major.b-flat`**, **`scales-keys.major.e-flat`**, `scales-keys.signature.write` | KB `play-scale-or-triad` (ext, C3: black-key tonics); WKS (works today); SM `spot-scale-note` (ext, C3); MC `key-facts` (ext, C3: key objects) | none |
| `g2-scales-keys-03-key-signature-or-accidentals` *Key signature or accidentals* | Write a scale with its key signature or with accidentals, and find the notes in a melody that need an accidental. | the three keys above | `scales-keys.signature.read`, **`scales-keys.accidentals.needed`** | FIP `needs-accidental` (new, C3); SM `spot-scale-note` (ext: `missing-sign` with no key signature, descending); MC `key-facts` (ext: all seven Grade 2 major keys); PN `scale-complete` (new, C3, after B6) | none |

#### Unit `scales-3`: Minor keys (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms (UK / US) |
| --- | --- | --- | --- | --- | --- |
| `g2-scales-keys-04-the-relative-minor` *The relative minor* | Hear the minor sound and find the minor key that shares a major key's signature. | `scales-keys.major.c`, `pitch.steps.semitone` | **`scales-keys.minor.relative`**, **`scales-keys.signature.read-minor`** | EAR `major-or-minor-by-ear` (new, C3); MC `key-facts` (ext, C3: `ask: 'relative'`); KB (play A minor from the key signature's notes, authored); MU (pairs) | minor; minor key; relative minor; relative major |
| `g2-scales-keys-05-the-harmonic-minor-scale` *The harmonic minor scale* | Raise the 7th note of A minor and hear the wide step it makes. | the above | **`scales-keys.minor.harmonic`** | KB `play-scale-or-triad` (ext, C3: `harmonic-minor`); MC `tone-or-semitone` (ext, C3: minor scales, tone-and-a-half); SM `spot-scale-note` (ext, C3: minor); EAR (with or without the raised 7th) | harmonic minor scale; tone and a half / step and a half (pending Q9, Q20) |
| `g2-scales-keys-06-e-minor-and-d-minor` *E minor and D minor* | Build E and D harmonic minor and write their key signatures. | the above | `scales-keys.minor.harmonic`, `scales-keys.signature.read-minor`, `scales-keys.signature.write` | WKS `write-key-signature` (works today: it already accepts minor keys); KB `play-scale-or-triad` (ext); SM `spot-scale-note` (ext); MC `key-facts` (ext) | none |
| `g2-scales-keys-07-major-or-minor` *Major or minor?* | Decide whether a melody is in the major key or its relative minor, using the raised 7th as the clue. | the above | **`scales-keys.key.identify`** | MC `key-facts` (ext, C3: `ask: 'melody-key'`); EAR `major-or-minor-by-ear` (new); FIP (find the raised 7th, authored) | none |

#### Unit `harmony-2`: Intervals and tonic triads (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g2-intervals-01-intervals-and-degrees-in-new-keys` *Intervals and degrees in new keys* | Number intervals above the tonic and the degrees of the scale in every Grade 2 key, major and minor. | `intervals.number.read`, `scales-keys.degrees.number`, `scales-keys.minor.harmonic` | `intervals.number.read`, `intervals.number.write`, **`scales-keys.degrees.minor`** | MC `interval-by-number` (ext, C4: key objects, minor); PN `interval-write` (new, C4: by number); MC `key-facts` (ext: degree asks in minor, pending Q10); EAR `contrast-by-ear` | none |
| `g2-harmony-01-major-and-minor-tonic-triads` *Major and minor tonic triads* | Build and name tonic triads in the Grade 2 keys, and hear major from minor. | `harmony.tonic-triad.build`, `harmony.tonic-triad.identify`, `scales-keys.minor.relative` | `harmony.tonic-triad.build`, `harmony.tonic-triad.identify`, **`harmony.tonic-triad.minor`** | KB `play-scale-or-triad` (ext, C3: minor triads, black-key roots); MC `key-facts` (ext: `from-triad` minor; `is-tonic-triad`); PN `triad-complete` (new, C4); EAR `major-or-minor-by-ear` (new: triads) | minor triad; major triad |

#### Unit `terms-2`: Terms and signs (5 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g2-terms-01-very-slow-to-very-fast` *Very slow to very fast* | Hear and name the slowest and fastest speed words. | `terms.tempo.italian` | `terms.tempo.italian` | EAR (same tune at two speeds, authored); ORD (slowest to fastest); MU; MC | grave, largo, presto, vivace, vivo (lento revisited) |
| `g2-terms-02-holding-back-and-moving-on` *Holding back and moving on* | Hear a sudden hold-back, a broadening, and "more" or "less" movement. | `terms.tempo.italian` | `terms.tempo.italian`, **`terms.words.modifiers`** | EAR (needs B2 and B4: *riten.*, *allargando*, *più mosso*, *meno mosso* audible); MU; MC; SM (a sign that does not match the sound) | ritenuto, allargando, più, meno, più mosso, meno mosso |
| `g2-terms-03-little-words` *The little words* | Read the small words that join and change other terms. | `terms.words.modifiers` | `terms.words.modifiers` | MU; MC; ORD (build a phrase, authored); FIP (find "senza", authored) | con (col), e (ed), ma, senza, non troppo, poco a poco |
| `g2-terms-04-character-and-style` *Character and style* | Hear and name expressive, graceful and march-like playing, and the *fp* sign. | `terms.expression.italian`, `terms.dynamics.signs` | `terms.expression.italian`, `terms.dynamics.signs` | EAR (needs B2/B3/B4 for *fp*); MU; MC | espressivo, grazioso, alla marcia, con moto, fp (fortepiano) |
| `g2-terms-05-new-signs` *More articulation signs* (pending Q1) | Hear and read tenuto, staccatissimo, semi-staccato and the strong accent. | `terms.articulation.signs` | `terms.articulation.signs` | EAR (needs B2/B3/B4); MU (sign to meaning); SM (sign that does not match the sound) | tenuto, staccatissimo, semi-staccato (mezzo staccato), strong accent (marcato) |

#### Unit `reading-1`: Music in context (1 lesson)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g2-score-reading-01-music-in-context` *Reading a whole melody* | Answer questions about one melody: its key, time, highest note, softest place, degrees and rhythms. | all of Grade 2 | `score-reading.passage.find-features`, **`score-reading.passage.key-and-shape`** | FIP (authored); MC (true or false, authored); EAR (which bar did you hear); MC `key-facts` (ext: `melody-key`) | none |

### 2.4 Grade 3 (26 lessons)

#### Unit `rhythm-5`: Compound time (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g3-rhythm-01-six-eight` *6/8: beats in threes* | Feel two dotted-crotchet beats, each split into three quavers, and read 6/8. | `rhythm.note-values.dotted`, `rhythm.time.read-signature` | **`rhythm.time.compound`**, **`rhythm.perform.compound`** | TAP `tap-note-values` (ext, C1a: compound); EAR (2/4 or 6/8 at the same beat); MC `count-beats` (ext, C1b: compound `meaning`); CB `complete-the-bar` (ext, C1a) | compound time; compound duple (pending Q7 for beat wording) |
| `g3-rhythm-02-nine-eight-and-twelve-eight` *9/8 and 12/8* | Count three and four dotted beats, and name every time signature as simple or compound, duple, triple or quadruple. | `rhythm.time.compound` | `rhythm.time.compound`, **`rhythm.time.classify`**, `rhythm.perform.compound` | MC `count-beats` (ext: `ask: 'metre'`); TAP `tap-note-values` (ext); MU (signature to name); SM `spot-the-bar` (ext, C1a: compound) | compound triple; compound quadruple; simple duple/triple/quadruple are words built from Grade 1 terms |
| `g3-rhythm-03-compound-rhythms` *Rhythms inside a dotted beat* | Read and tap the common patterns that fill a dotted beat. | `rhythm.time.compound`, `rhythm.note-values.semiquaver` | `rhythm.perform.compound`, `rhythm.time.complete-bar` | TAP `tap-note-values` (ext: crotchet-quaver, quaver-crotchet, dotted quaver-semiquaver-quaver); EAR; CB `complete-the-bar` (ext); MC `count-beats` (ext) | none |
| `g3-rhythm-04-grouping-in-compound-time` *Grouping in compound time* | Beam in dotted beats and write rests the standard way in 6/8, 9/8 and 12/8. | `rhythm.time.compound`, `rhythm.grouping.beams` | **`rhythm.grouping.compound`** | FB `fix-beaming` (ext, C1b: 9/8 and 12/8 added); MC (which rests, authored); SM (rests correct or not, authored); CB `complete-the-bar` (ext, `checkGrouping`) | none (rest rules pending Q4) |

#### Unit `rhythm-6`: Shorter notes, any time signature (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms (UK / US) |
| --- | --- | --- | --- | --- | --- |
| `g3-rhythm-05-demisemiquavers` *Demisemiquavers* | Read the demisemiquaver and its rest, and exchange it for longer values. | `rhythm.note-values.semiquaver`, `rhythm.note-values.compare` | **`rhythm.note-values.demisemiquaver`**, `rhythm.note-values.compare` | MC `choose-note-value` (ext, C1b: eighth-beat lengths); MU `match-note-values` (ext); ORD `order-note-values` (ext); MC `count-beats` (ext: `exchange`, "how many demisemiquavers in a dotted quaver"); EAR | demisemiquaver / thirty-second note; demisemiquaver rest / thirty-second rest |
| `g3-rhythm-06-simple-or-compound` *Simple or compound?* | Work out any Grade 3 time signature from a bar, tell 3/8 from 6/8, and add bar lines in compound time. | the lessons above | `rhythm.time.identify`, `rhythm.time.classify`, `rhythm.time.add-bar-lines` | MC `count-beats` (ext: `fits` across simple and compound); PBL `place-bar-lines` (ext, C1a: compound); SM `spot-the-bar` (ext) | none |
| `g3-rhythm-07-twice-the-value` *Same rhythm, twice the value* | Rewrite a bar with notes of twice the value and choose the new time signature. | `rhythm.time.rewrite-values` | `rhythm.time.rewrite-values` | MC `rewrite-values` (ext of the C1b generator: `direction: 'double'`); EAR; MC `count-beats` | none (allowed signature pairs pending Q17) |

#### Unit `pitch-3`: High, low and an octave apart (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g3-pitch-01-beyond-two-ledger-lines` *More ledger lines* | Read notes three ledger lines (and more) above and below both staves. | `pitch.treble.two-ledger`, `pitch.bass.two-ledger` | **`pitch.treble.many-ledger`**, **`pitch.bass.many-ledger`** | NOS `name-note-on-stave` (ext, C2: positions to -6 and 14; B5 widens NOS); KB `play-written-note` (ext, C2); MC `choose-clef` (new, C2) | 8va / ottava (pending Q1) |
| `g3-pitch-02-octave-transposition` *Moving a tune an octave* | Rewrite a melody an octave lower in the bass clef or an octave higher in the treble clef. | `pitch.clefs.same-note`, the skills above | **`pitch.transpose.octave`** | MC `octave-transpose` (new, C2: passage options); PN `octave-transpose` write mode (C2, after B6); EAR (same tune, octave apart or not); SM (one wrong note in a transposition, authored) | transpose; transposition |

#### Unit `scales-4`: Major keys to four sharps and flats (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g3-scales-keys-01-e-major-and-a-flat-major` *E major and A♭ major* | Build the two keys with four sharps and four flats. | `scales-keys.major.a`, `scales-keys.major.e-flat` | **`scales-keys.major.e`**, **`scales-keys.major.a-flat`** | KB `play-scale-or-triad` (ext, C3); WKS (works today); SM `spot-scale-note` (ext); MC `key-facts` (ext) | none |
| `g3-scales-keys-02-key-signatures-to-four` *Key signatures up to four* | Write and read every major key signature up to four sharps or flats, in order. | the above | `scales-keys.signature.read`, `scales-keys.signature.write` | WKS (works today, both clefs); ORD (the order of sharps, of flats); MC `key-facts` (ext); SM (a signature in the wrong order, authored) | order of sharps; order of flats (words only) |

#### Unit `scales-5`: Minor keys to four, both forms (5 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g3-scales-keys-03-b-f-sharp-and-c-sharp-minor` *B, F♯ and C♯ minor* | Find the relative minors of D, A and E major and build their harmonic minor scales. | `scales-keys.minor.relative`, `scales-keys.minor.harmonic` | `scales-keys.minor.relative`, `scales-keys.minor.harmonic`, `scales-keys.signature.read-minor` | MC `key-facts` (ext); KB `play-scale-or-triad` (ext); SM `spot-scale-note` (ext); WKS | none (E♯ and B♯ explained in words) |
| `g3-scales-keys-04-g-c-and-f-minor` *G, C and F minor* | Find the relative minors of B♭, E♭ and A♭ major and build their harmonic minor scales. | the above | the same three skills | as above | none |
| `g3-scales-keys-05-the-melodic-minor-scale` *The melodic minor scale* | Raise the 6th and 7th going up, and come down with the key signature's own notes. | `scales-keys.minor.harmonic` | **`scales-keys.minor.melodic`** | KB `play-scale-or-triad` (ext: up, then down as a second question; KB holds 8 notes); EAR (up or down form); SM `spot-scale-note` (ext: melodic); PN `scale-complete` (new) | melodic minor scale |
| `g3-scales-keys-06-harmonic-or-melodic` *Harmonic or melodic?* | Tell the two minor forms apart and correct a wrongly written minor scale. | the above | `scales-keys.minor.harmonic`, `scales-keys.minor.melodic` | MC (which form, `spot-scale-note` ext); SM `spot-scale-note` (ext: two wrong notes, as the paper asks); PN `scale-complete` (new) | none |
| `g3-scales-keys-07-finding-the-key` *Finding the key* | Name the key of a melody in any Grade 3 key, say which notes need no accidental, and number degrees. | `scales-keys.key.identify`, `scales-keys.accidentals.needed`, `scales-keys.degrees.minor` | `scales-keys.key.identify`, `scales-keys.accidentals.needed`, `scales-keys.degrees.minor` | MC `key-facts` (ext: `melody-key`); FIP `needs-accidental` (new); MC `key-facts` (degree asks) | none |

#### Unit `harmony-3`: Intervals by type, and tonic triads (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g3-intervals-01-perfect-intervals` *Perfect intervals* | Hear and name the perfect 4th, 5th and octave above the tonic. | `intervals.number.read` | **`intervals.quality.perfect`**, **`intervals.quality.hear`** | MC `interval-quality` (new, C4); EAR `major-or-minor-by-ear` (new: `ask: 'perfect'`); KB (play a perfect 5th above, authored) | perfect (interval) |
| `g3-intervals-02-major-and-minor-intervals` *Major and minor intervals* | Tell major from minor 2nds, 3rds, 6ths and 7ths above the tonic, in major and minor keys. | the above, `scales-keys.minor.harmonic` | **`intervals.quality.major-minor`**, `intervals.quality.hear` | MC `interval-quality` (new); EAR `major-or-minor-by-ear` (new: 3rds and 6ths); MU; KB (authored) | major (interval); minor (interval) |
| `g3-intervals-03-writing-intervals` *Writing intervals* | Write the note a named interval above the tonic, using the raised 7th where the key needs it. | the above | **`intervals.quality.write`** | PN `interval-write` (new, C4: number and type); NOS `interval-place` (ext, C4: octave allowed once a tonic is shown); MC `interval-quality` | none |
| `g3-harmony-01-tonic-triads-in-every-key` *Tonic triads in every key* | Build, complete and name tonic triads in every key up to four sharps or flats. | `harmony.tonic-triad.build`, `harmony.tonic-triad.minor` | `harmony.tonic-triad.build`, `harmony.tonic-triad.identify`, `harmony.tonic-triad.minor` | PN `triad-complete` (new); MC `key-facts` (ext: `from-triad`, `is-tonic-triad`); KB `play-scale-or-triad` (ext) | none |

#### Unit `terms-3`: Terms and signs (5 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g3-terms-01-speed-and-stature` *Speed and stature* | Hear and name new speed and bearing words. | `terms.tempo.italian` | `terms.tempo.italian`, `terms.expression.italian` | EAR (authored); ORD (andante, andantino, allegro, presto, prestissimo; pending Q13); MU; MC | andantino, prestissimo, animato, maestoso, sostenuto |
| `g3-terms-02-strong-and-heavy` *Strong and heavy* | Hear and name forceful playing. | `terms.expression.italian` | `terms.expression.italian` | EAR; MU; MC | agitato, con forza, energico, pesante, risoluto, marcato |
| `g3-terms-03-light-and-gentle` *Light, playful and calm* | Hear and name light, playful, plain, calm and sad playing. | `terms.expression.italian` | `terms.expression.italian` | EAR; MU; MC | giocoso, leggiero, scherzando, semplice, tranquillo, triste (tristamente) |
| `g3-terms-04-always-suddenly-and-sforzando` *Always, suddenly, and forced* | Read *sempre*, *subito*, *simile*, *ben*, *prima/primo*, and hear a sforzando. | `terms.words.modifiers`, `terms.dynamics.signs` | `terms.words.modifiers`, `terms.dynamics.signs` | EAR (needs B2/B3/B4 for *sf*/*sfz*); MU; MC; FIP (find the *sfz*, authored) | ben, sempre, subito, simile, prima (primo), sforzando (sforzato, sf, sfz) |
| `g3-terms-05-signs-for-long-scores` *Signs for long scores* (pending Q1) | Read the 8va sign, volta brackets and multi-bar rests. | `terms.signs.repeats-and-pauses` | **`terms.signs.octave`**, **`terms.signs.bars-and-endings`** | EAR (needs B2/B3/B4: volta playback order, 8va sounds higher); MU; MC; FIP | 8va (ottava); volta bracket (first-time and second-time bars / first and second endings); multi-bar rest (multimeasure rest) |

#### Unit `reading-2`: Music in context (1 lesson)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g3-score-reading-01-music-in-context` *Reading a longer melody* | Answer questions about one melody in a Grade 3 key and time signature. | all of Grade 3 | `score-reading.passage.find-features`, `score-reading.passage.key-and-shape` | FIP; MC (true or false, compare altered copies of a bar, authored); EAR; MC `key-facts` (ext) | none |

### 2.5 Order and dependencies for learners

- Inside each grade, rhythm, pitch, keys and terms units do not depend on
  each other, as at Grade 1. The minor unit depends on the major-keys unit.
  The intervals and triads unit depends on both.
- Grade 3 `scales-5` assumes Grade 2 `scales-3`. Grade 3 `harmony-3` assumes
  Grade 3 `scales-4` and `scales-5`.
- `prerequisites` in lesson files list only lessons that exist when the lesson
  is written (guide section 8), so authors fill them in from what is merged.

---

## 3. Gap analysis against the code

### 3.1 What the engine already does (checked by running it)

Every line below was run against `src/engine` on 7 December 2026 (a script
importing `rhythm` and `pitch`). Files and functions are cited so the claims
can be checked again.

| Fact | Result | Where |
| --- | --- | --- |
| Metre names | 6/8 compound duple, 9/8 compound triple, 12/8 compound quadruple; 2/2, 3/2, 4/2 simple duple, triple, quadruple; 3/8 simple triple | `rhythm/metre.ts` `metreKind`, `metreName` |
| Felt beat | compound: dotted note (3/8 in 6/8); 2/2: minim | `metre.ts` `beatLength` |
| Beaming, 2/2 | eight quavers beamed in two fours (one per minim beat) | `rhythm/beams.ts` `beamGroups` |
| Beaming, 2/2 semiquavers | eight semiquavers beamed as **one** group of 8 (see Q3) | same |
| Beaming, 3/8 | six semiquavers beamed as one group | same |
| Beaming, triplets | a triplet of quavers in 2/4 beamed as one group of three | same |
| Rests, 9/8 | a dotted minim rest over beats 1 and 2 is flagged ("write a separate dotted crotchet rest for each beat") | `rhythm/grouping.ts` `groupingProblems` |
| Rests, 6/8 | quaver note then crotchet rest inside one dotted beat: **accepted** (see Q4); crotchet rest then quaver: accepted | same |
| Rests, 2/4 | a dotted crotchet rest on beat 1: **accepted** (see Q5) | same |
| Rest filling | 6/8 gap of quavers 2 and 3: two quaver rests; 12/8 first half: one dotted minim rest | `rhythm/rest-fill.ts` `restsToFill` |
| Triplet lengths | a crotchet-and-quaver triplet plus three triplet quavers fills 2/4 exactly | `rhythm/duration.ts` `durationLength` |
| Keys | A, E, D, B, F♯, C♯, G, C, F minor; A, B♭, E♭, E, A♭ major: signatures 0, 1, -1, 2, 3, 4, -2, -3, -4; 3, -2, -3, 4, -4; relative keys correct | `pitch/key.ts` `keySignature`, `relativeKey` |
| Harmonic minor | e.g. F♯ minor: F♯ G♯ A B C♯ D E♯ F♯; C♯ minor ends B♯ C♯ | `key.ts` `scale` |
| Melodic minor | up with raised 6th and 7th, down as the key signature (e.g. F minor up F G A♭ B♭ C D E F, down F E♭ D♭ C B♭ A♭ G F) | `key.ts` `scale(..., 'melodic-minor', ..., direction)` |
| Degree 7 in minor | the raised note (G♯ in A minor), because `degree` uses the harmonic form | `key.ts` `degree` |
| Interval quality | above F♯ in F♯ harmonic minor: major 2nd, minor 3rd, perfect 4th, perfect 5th, minor 6th, major 7th, perfect 8th | `pitch/interval.ts` `intervalBetween`, `intervalName` |
| Minor tonic triad | C♯ minor: C♯4 E4 G♯4 | `pitch/triad.ts` `triadPitches` |
| Octave transposition | G4 down a perfect 8th is G3, which is stave position 7 in bass clef | `interval.ts` `transpose`; `pitch/core.ts` `stavePosition` |
| Key signature layout | sharps and flats for every signature in treble, bass, alto, tenor | `key.ts` `keySignaturePositions` |

Small engine notes: `intervalName` calls a unison "perfect 1st" (no Grade 2 or 3
question needs a unison). Chromatic-scale spelling and Roman numerals for
melodic-minor chords (handover backlog 11) are Grade 4 and 5 matters.

### 3.2 Topic by topic

Columns: **Engine** (can it compute it), **Draw** and **Edit** (the stave),
**Type** (a question type exists), **Gen** (a generator exists), **Audio** (it
can be heard). "Yes" means checked in the code; a gap names the files likely
affected.

| Topic | Engine | Draw | Edit | Type | Gen | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 2/2, 3/2, 4/2, 3/8 | Yes | Numbers yes. **C and ¢ no**: `components/stave/notation/to-vexflow.ts` `timeSpec` writes `beats/beatUnit` only; `TimeSignature` in `engine/types.ts` has no symbol field | Yes | Yes (every type takes any `timeSchema`) | **Partly.** `shared/params.ts` `simpleTimeSchema` admits them, but `count-beats` (`fits`, `meaning`) is limited to x/4, `fix-beaming` `ALLOWED_TIMES` is 2/4, 3/4, 4/4, 6/8, and `choose-note-value` `beats` speaks of crotchet beats | Yes (`audio/timing.ts` clicks the felt beat) |
| Semiquaver beaming in minim beats | Beams a whole minim beat (Q3) | follows engine | n/a | `fix-beaming` marks by engine | as left | n/a |
| Breve and breve rest | Yes (`duration.ts`; `metre.ts` `isWholeBarRest` for 4/2) | Yes (`'1/2'` in `to-vexflow.ts`). **Check visually:** `restKey` puts every rest but the semibreve on the middle line | Yes | Yes | `choose-note-value` and friends need a breve option (C1b) | Yes |
| Rests in the new times | Yes (`groupingProblems` applies the triple and quadruple rules; Q5, Q6) | Yes | Yes | CB `checkGrouping`, SM | authored | n/a |
| Halving and doubling values | Yes (lengths) | Yes | n/a | MC with passage options | **None.** New `rewrite-values` | Yes |
| Triplets: length, beaming | Yes | **Bracket grouping is wrong for mixed values**: `components/stave/notation/tuplets.ts` `tupletChunks` cuts groups every `actual` events, so a crotchet-and-quaver triplet (2 events) is merged with the next group. Needs an engine function that groups by length (new in `engine/api.ts`, `rhythm`) | **No**: tuplets are "not allowed" in the editor (`stave/edit/constraints.ts` `isTupletEvent`) | **TAP refuses tuplets** (`questions/tap-rhythm/schema.ts`, "No tuplets in Phase 0"); a `Glyph` cannot be a tuplet (`face-schema.ts` `plainDurationSchema`), so a triplet appears only inside a passage | **None**: every generator takes `plainDurationSchema` values | Yes (`durationLength` includes the ratio; the pad uses `onsetTimes`) |
| Two ledger lines | Yes | Yes | Yes (editable to three, `stave-interaction.md` 2.5) | Yes (NOS identify allows positions -4 to 12) | Yes (`name-note-on-stave`, `play-written-note` allow -4 to 12) | Yes |
| Same pitch, other clef | Yes | Yes | Yes | MC; **writing a note beside a shown note needs PN** | `same-note-other-clef` has only five notes (A3 to E4; `generators-grade-1.md` 1.2 item 5). New `choose-clef`, `ask: 'higher'` | Yes |
| Major keys A, B♭, E♭ (and E, A♭) | Yes | Yes | Yes | Yes (KB marks by MIDI, so black-key tonics are fine) | **Letter tonics only**: `shared/params.ts` `tonicListSchema`, `shared/pitch-utils.ts` `majorKey`, used by `key-facts`, `spot-scale-note`, `play-scale-or-triad`, `interval-by-number`, `interval-place`, `tone-or-semitone`. So B♭, E♭, A♭ cannot be asked. `write-key-signature` already takes any `Key` | Yes |
| Relative and harmonic minor (A, E, D) | Yes | Yes | Yes | Yes (NOS accidentals ±1 cover G♯, C♯, D♯) | **No generator handles minor**: all call `majorKey`; `key-facts` and `play-scale-or-triad` hard-code `quality: 'major'` for triads. `write-key-signature` already accepts minor keys. `contrast-by-ear` has no major/minor ask | Yes |
| Accidentals needed without a key signature | Yes (`degree`, `signatureAccidentals`) | Yes | n/a | FIP exists | **None**: new `needs-accidental` | n/a |
| Intervals by number in new keys | Yes | Yes | Yes | Yes | Major, letter tonics only (as above) | Yes |
| Tonic triads, minor | Yes | Yes (chords) | Chord editing exists in full edit mode, but no question type uses it | **No type adds a note to a written triad**: needs PN | `key-facts` `from-triad` major only | Yes |
| Degrees in minor | Yes (harmonic 7th; Q10) | n/a | n/a | MC | `key-facts` degree asks major only | n/a |
| Grade 2 terms: speed changes | `Expression.tempoChanges` kinds are `accel`, `rit`, `rall`, `a-tempo` only (`types.ts`). **No sudden change** (*ritenuto*, *più mosso*, *meno mosso*) and **no *allargando*** (`engine/expression/tempo.ts`) | as words only | n/a | EAR | authored | **Cannot be heard** without the engine change (`audio/performance.ts` uses the tempo map) |
| *fp*, *sf*, *sfz* | **`DynamicLevel` has no fp, sf, sfz** (`types.ts`; `engine/expression/loudness.ts`) | no glyph (`stave/render/expression.ts`) | n/a | MU, MC | authored | no |
| Tenuto | Yes (`Articulation`) | Yes | n/a | Yes | authored | Yes (full length, `expression/length.ts`) |
| Staccatissimo, strong accent | **Not in `Articulation`** (`types.ts`) | no (VexFlow has `a'` and `a^`) | n/a | MU, MC | authored | no |
| Semi-staccato | Can be written (staccato under a slur, or staccato with tenuto) | Yes | n/a | Yes | authored | **Wrong sound**: in `expression/length.ts` `soundingDetails` a slur beats staccato (plays legato) and staccato beats tenuto (plays short, 0.4) |
| Music in context | Yes | Yes | n/a | FIP, MC, EAR | authored (by design) | Yes |
| Compound time | Yes (metre, beams, grouping, rest filling) | Yes | Yes | TAP accepts compound (the pad's `onset-map.ts` handles a dotted felt beat). **Reason wording**: `beats()` in `questions/notation/reason-helpers.ts` and `tap-rhythm/reason.ts` counts one beat as `1/beatUnit`, so in 6/8 a quaver is "1 beat" and a dotted crotchet "3 beats" (Q7) | **Refused**: `tap-note-values` ("Only simple time is supported for now"), `simpleTimeSchema` in `complete-the-bar`, `spot-the-bar`, `place-bar-lines`, `choose-note-value`, `tap-rests-and-ties`; `count-beats` x/4 only; `fix-beaming` 6/8 only (no 9/8, 12/8). `shared/bars.ts` `allowedAt` already uses the felt beat, so the bar builder needs only small changes | Yes |
| Compound rest rules | Partly (Q4) | | | | | |
| Demisemiquaver | Yes | Yes (`'32'`) | Yes | Yes | **Refused**: `shared/bars.ts` `isQuarterBeat` and `shared/params.ts` `checkPool` reject any length that is not a whole number of semiquavers (also the dotted semiquaver). `beats()` writes such lengths as decimals ("0.13 beats") | Yes. **Do not tap** (Q16) |
| Beyond two ledger lines | Yes | Yes (display has no limit) | to three ledger lines (-6 to 14) | **NOS identify limited to -4 to 12** (`questions/note-on-stave/schema.ts`); `where()` says "far below the stave" beyond the second ledger line (`reason-helpers.ts`) | `name-note-on-stave`, `play-written-note` params limited to -4 to 12 | Yes |
| 8va | **No**: nothing in `Expression` | no (VexFlow `TextBracket`) | n/a | MU, MC | authored | no: must also sound an octave higher (`audio/performance.ts`) |
| Octave transposition | Yes (`transpose` by a perfect 8th) | Yes | Single-note mode only | MC with passage options; **writing a melody needs PN** | **None**: new `octave-transpose` | Yes |
| Keys to four sharps or flats, major and minor | Yes | Yes | Yes | Yes | as the major and minor rows above | Yes |
| Melodic minor | Yes | Yes | Yes | **KB holds at most 8 targets** (`questions/play-keyboard/schema.ts`), so up and down (15 notes) is two questions | none | Yes |
| Interval quality | Yes | Yes | Yes | MC; **writing above a shown tonic needs PN** | **None**: `interval-by-number` numbers only; `interval-place` numbers only, no 8th (it cannot show the tonic; backlog 10) | Yes; no by-ear major/minor generator |
| Grade 3 terms | words: fine | words: fine | n/a | MU, MC | authored | *sf*/*sfz* as the *fp* row |
| Volta brackets | **No** (`BarMarker`, `EndBarline` have no volta; `expression/order.ts` `performanceOrder` cannot follow first and second time bars) | no (VexFlow `Volta`) | n/a | MU, MC | authored | no |
| Multi-bar rests | **No representation** (a `Bar` is its events) | no (VexFlow `MultiMeasureRest`) | n/a | MU, MC | authored | silence of N bars: needs a decision on representation |

### 3.3 Gaps outside the stave and generators

1. **Generator determinism.** The order of `rng` calls is part of each
   generator's specification (`generators-grade-1.md`, opening). Grade 1
   lessons and the Grade 1 mock depend on today's draws. Every extension must
   keep existing params drawing exactly what they draw now: new behaviour
   comes from new params or new `ask` values, never from changed defaults.
2. **Key params.** Many generators take `keys: Letter[]`. They need to accept
   full `Key` objects (tonic with accidental, and mode) while still reading
   the old letter lists the same way.
3. **Glossary in generator tests.** `src/lesson/generators/shared/test-kit.ts`
   reads only `content/glossary/1.json`, so generators that link Grade 2 or 3
   terms would fail its link check. It should read every glossary file.
4. **Skill list.** New skill ids must be added to the tables in section 9 of
   `docs/lesson-authoring-guide.md`, then `node scripts/generate-skills.mjs`
   rewrites `src/lesson/skills.ts`. The coverage map
   (`src/lesson/generators/coverage.ts`) and its test need the new rows.
5. **A new question type needs a database migration.** The `question_type`
   enum in the database lists the 13 types (migrations 0001 and 0003). Adding
   `place-notes` needs a migration (0006) that the owner applies, and an entry
   in `DB_QUESTION_TYPES` (`src/sync/wire.ts`), or attempts at it stay on the device only.
6. **Mock papers** have six sections at Grade 1 (no music in context). The
   ABRSM papers have seven. The mock schema (`src/mock/schema.ts`) can already
   express seven sections and authored banks, so Grades 2 and 3 need content
   only.
7. **Section 10 of the authoring guide** (lesson lists) must gain Grades 2
   and 3 before lesson authors start: the brief tells them to take ids, titles
   and summaries from it.

---

## 4. Build tasks

Each task below is sized for one sub-agent in its own worktree
(`handover.md` section 6). "Owns" lists the files it may edit. Tasks in the
same wave can run in parallel because their owned files do not overlap.
Shared registry files (`src/lesson/generators/index.ts`,
`src/lesson/questions/index.ts`, `src/components/site/games.ts`) take a
one-line addition each; the orchestrator merges those lines. Since 15 Dec 2026 a
generator or question type also takes a line in its folder's `load.ts` (the
on-demand loader; `load.test.ts` fails if the two disagree).

### Wave 0: the owner (blocks some tasks, not all)

Answers to section 5. Tasks that need a ruling say so. Without answers,
waves 1 and 3 can still start on everything not marked.

### Wave 1: design and data (parallel)

| Id | Task | Model | Owns | Needs |
| --- | --- | --- | --- | --- |
| A1 | **Contracts for Grades 2 and 3.** Design and make the backward-compatible changes to `src/engine/types.ts` and `src/engine/api.ts`: `TimeSignature.symbol?: 'common' \| 'cut'`; `Articulation` adds `staccatissimo`, `marcato`, and a decision for semi-staccato; dynamics *fp*, *sf*, *sfz* (as levels or as accents on an event); tempo changes `riten`, `allargando`, `piu-mosso`, `meno-mosso`; an 8va span; volta brackets; a multi-bar rest representation; `rhythm.tupletGroups(bar)` (groups by length); a beat-description helper for compound and minim beats. Write `docs/grades-2-3-platform.md` with the contract and the build notes for B1 to B5 | Opus | the two contract files, the new doc | Q1, Q7 |
| A2 | **`place-notes` question type design.** One type for: complete a scale, add the missing note of a triad, write an interval above a shown tonic, rewrite a note or melody in the other clef, transpose a melody. Shown notes are locked; blanks (fixed rhythm) take a pitch; a blank may be a note added to a chord. Payload, answer, marking, reasons in UK terms with links, stave mode needed (B3), accessibility, and the migration. Adds section 2.14 to `docs/question-payloads.md` | Opus | `docs/question-payloads.md` (new section only) | none |
| A3 | **Generator specifications for Grades 2 and 3.** For every (ext) and (new) generator in section 2: params, `rng` call order, distractors in priority order, prompts, reasons, skills served, and the guarantee that old params draw exactly as before. Write `docs/generators-grades-2-3.md` in the style of `generators-grade-1.md` | Opus | the new doc | A2 (for the PN generators), Q3 to Q6, Q9 to Q11 |
| A4 | **Authoring guide for Grades 2 and 3.** Add the Appendix A skill ids to section 9, the lesson lists of section 2 to section 10, Grade 2 and 3 notes to section 7 (US terms), and run `node scripts/generate-skills.mjs` | Haiku | `docs/lesson-authoring-guide.md`, `src/lesson/skills.ts` | this plan |
| A5 | **Glossary.** `content/glossary/2.json` and `3.json` from Appendix B (definitions in lesson voice, 60 words at most, `us` where given, `language: "it"` for Italian); make `generators/shared/test-kit.ts` read every glossary file | Haiku | the two glossary files, `test-kit.ts` | Q13, Q20 for two entries |

### Wave 2: platform (B1 and B2 in parallel; then B3, B4, B5 in parallel; then B6)

| Id | Task | Model | Owns | Needs |
| --- | --- | --- | --- | --- |
| B1 | **Rhythm engine.** `tupletGroups`; the rulings from Q3 to Q6 in `beamGroups` and `groupingProblems`; the beat-description helper; table tests for every Grade 2 and 3 time signature | Sonnet | `src/engine/rhythm/**` | A1, Q3 to Q6 |
| B2 | **Expression engine.** Loudness for *fp*, *sf*, *sfz* and the strong accent; lengths for staccatissimo and semi-staccato (fix the slur and staccato precedence for semi-staccato); tempo map for *riten.*, *allargando*, *più mosso*, *meno mosso*; `performanceOrder` with volta brackets; `validateExpression` for the new fields; the Zod passage schemas | Sonnet | `src/engine/expression/**`, `src/lesson/questions/face-view/face-schema.ts`, exhibit validation in `src/lesson/schema.ts` | A1 |
| B3 | **Stave.** Tuplet brackets from `tupletGroups`; C and ¢; staccatissimo and marcato glyphs; *fp*, *sf*, *sfz*; 8va bracket; volta bracket; multi-bar rest; check the breve rest position; descriptions for screen readers; the locked-notes and chord-blank mode that `place-notes` needs. Dev harness and 390 px screenshots | Sonnet | `src/components/stave/**` | A1, A2, B1 |
| B4 | **Audio.** Play the new dynamics, articulations and tempo changes from B2; 8va sounds an octave higher; volta order. Snapshot test: passages without the new fields schedule exactly as before | Sonnet | `src/audio/**` | B2 |
| B5 | **Question platform.** NOS identify positions -6 to 14 and `where()` texts for the third ledger line; TAP accepts triplets (quaver triplets at least) and compound time end to end; `beats()` per Q7 in both helpers; demisemiquaver lengths in words | Sonnet | `src/lesson/questions/**` except `place-notes` | B1, Q7, Q16 |
| B6 | **`place-notes` build.** The type from A2: schema, marking, component, tests, e2e with axe; migration `0006` adding it to the `question_type` enum, and `DB_QUESTION_TYPES`. The owner then applies 0006 | Sonnet | `src/lesson/questions/place-notes/**`, `supabase/migrations/0006_*.sql`, `DB_QUESTION_TYPES` in `src/sync/wire.ts` | A2, B3 |

### Wave 3: generators (C3 can start in wave 1; the rest after their platform)

| Id | Task | Model | Owns | Needs |
| --- | --- | --- | --- | --- |
| C3 | **Keys generators.** `Key` objects in `shared/params.ts` and `shared/pitch-utils.ts` (old letter lists still read the same); extend `key-facts` (minor, flat tonics, asks `relative`, `melody-key`, `is-tonic-triad`, minor triads and degrees), `spot-scale-note` (harmonic and melodic minor, descending, written with accidentals, two faults), `play-scale-or-triad` (black-key tonics, minor forms, minor triads), `tone-or-semitone` (minor scales, the tone and a half); new `needs-accidental` (FIP) and `major-or-minor-by-ear` (EAR: scales, triads, 3rds and 6ths, perfect intervals). `scale-complete` waits for B6 | Sonnet | those generator folders, `shared/params.ts`, `shared/pitch-utils.ts` | A3 (needs no platform task: the engine already does all of it) |
| C1a | **Rhythm generators: bars.** `shared/bars.ts` for compound time and triplets; extend `tap-note-values` (compound; triplet groups as a unit), `tap-rests-and-ties`, `complete-the-bar`, `spot-the-bar`, `place-bar-lines` (2/2 to 4/2, 3/8, compound) | Sonnet | those folders, `shared/bars.ts` | A3, B1, B5 |
| C1b | **Rhythm generators: values and grouping.** Extend `count-beats` (`fits` and `meaning` for every Grade 2 and 3 signature, `ask: 'metre'`, compound exchanges), `fix-beaming` (2/2, 3/2, 4/2, 3/8, 9/8, 12/8), `choose-note-value`, `match-note-values`, `order-note-values` (breve, demisemiquaver, eighth-beat lengths); new `rewrite-values` | Sonnet | those folders (reads, never edits, `shared/bars.ts`) | A3, B1, B5 |
| C2 | **Pitch generators.** Extend `name-note-on-stave` and `play-written-note` to positions -6 to 14; extend `same-note-other-clef` (wider range, several notes, `ask: 'higher'`); new `choose-clef`, new `octave-transpose` (MC now, PN write mode after B6) | Sonnet | those folders | A3, B5 (B6 for write modes) |
| C4 | **Interval and triad generators.** Extend `interval-by-number` and `interval-place` (keys as objects, minor, quality); new `interval-quality` (MC), `interval-write` (PN), `triad-complete` (PN), `scale-complete` (PN) | Sonnet | those folders | A3, C3 (shared key params), B6 |
| C5 | **Coverage and doc examples.** Rows in `coverage.ts` for every new skill; quick-reference rows in `docs/generators-grades-2-3.md` parsed by `doc-examples.test.ts` | Haiku | `coverage.ts`, `doc-examples.test.ts`, the quick-reference table | C1a to C4 |

### Wave 4: lessons (one Sonnet agent per unit, all in parallel once their generators exist)

Each agent gets `docs/briefs/lesson-author.md` plus a message naming its unit
and lessons from section 2 (the brief's "Grade 1" wording should be widened to
the grade in question). Every lesson is a draft.

| Id | Unit | Can start after |
| --- | --- | --- |
| D1 | G2 `pitch-2` (2) | A4, A5 (works on today's platform; the PN question waits for B6 and can be added later) |
| D2 | G2 `scales-2` (3) | A4, A5, C3 |
| D3 | G2 `scales-3` (4) | A4, A5, C3 |
| D4 | G2 `terms-2` lessons 1 and 3 (words only) | A4, A5 |
| D5 | G2 `terms-2` lessons 2, 4, 5 | B2, B3, B4, Q1 |
| D6 | G2 `rhythm-3` (5) | C1a, C1b, B3 (C and ¢) |
| D7 | G2 `rhythm-4` (3) | B1, B3, B5, C1a |
| D8 | G2 `harmony-2` (2) | C3, C4 |
| D9 | G3 `rhythm-5` (4) | C1a, C1b, Q4 |
| D10 | G3 `rhythm-6` (3) | C1b, B5 |
| D11 | G3 `pitch-3` (2) | C2, B5, B6 |
| D12 | G3 `scales-4` and `scales-5` (7) | C3, C4 (`scale-complete`) |
| D13 | G3 `harmony-3` (4) | C4 |
| D14 | G3 `terms-3` (5) | B2, B3, B4, Q1, Q13 |
| D15 | G2 `reading-1` and G3 `reading-2` (2) | all other lessons of the grade merged |

Five Sonnet agents in parallel is about the limit of the owner's usage window
(handover section 6: three agents use it up in about 1½ hours), so run them in
batches of two or three.

### Wave 5: mock papers and games (parallel)

| Id | Task | Model | Owns | Needs |
| --- | --- | --- | --- | --- |
| E1 | **Grade 2 mock paper**: `content/mocks/grade-2.json`, seven sections weighted like the exam (rhythm, pitch, keys and scales about three times as many marks as terms or music in context), music in context as an authored bank around one original melody, about 45 minutes | Sonnet | that file | C1a to C4 |
| E2 | **Grade 3 mock paper**: the same for Grade 3 | Sonnet | `content/mocks/grade-3.json` | C1a to C4 |
| E3 | **Bar Builder** (game): fill bars against the clock with note and rest tiles in a chosen family of time signatures (crotchet beats, minim and quaver beats, triplets, compound); a bar must add up, and a "tidy" bonus when `groupingProblems` finds nothing. Built on `complete-the-bar` and the stave's fill-the-gap mode | Sonnet | `src/games/bar-builder/**` | C1a |
| E4 | **Spot the Error** (game): one deliberate mistake per passage, drawn from a mixed pool (wrong number of beats, wrong beaming, badly grouped rests, a wrong scale note, a missing raised 7th, a wrong key signature, a wrong triad note); tap it before the clock runs out; decks per grade. Built on the `spot-*` generators and `fix-beaming` faults | Sonnet | `src/games/spot-the-error/**` | C1b, C3 |

### Wave 6: review

| Id | Task | Model |
| --- | --- | --- |
| R1 | Musical correctness sample: run each new generator with 20 seeds and check every key, spelling, interval and rest by hand against the engine and the owner's rulings; read every lesson's notated examples for minor keys and compound time | Opus (orchestrator) |
| R2 | `npm run e2e:sweep` over the new lessons; 390 px screenshots of triplets, compound beaming, C and ¢, 8va, volta, and every PN mode | Sonnet |

### Critical path

A1, then B1, then B3, then B6, then C4, then D13 (G3 intervals and triads).
C3 and D2 to D4 do not wait for any of it, so Grade 2 keys, minor keys and
two terms lessons can be written while the platform work runs.

---

## 5. Questions for the owner

Each has a recommendation, so "yes to all" is a valid answer.

1. **Which grade introduces each sign?** I could not read the grade columns
   of the signs table (section 1.4). *Recommendation:* C and ¢ with 2/2 at
   Grade 2 (`g2-rhythm-01`); tenuto, staccatissimo, semi-staccato and the
   strong accent at Grade 2 (`g2-terms-05`); 8va, volta brackets and
   multi-bar rests at Grade 3 (`g3-terms-05`). Please check page 18 of the
   specification and move any that belong to Grade 4 or 5.
2. **The breve note at Grade 2?** Your ruling uses the breve rest for a
   silent bar of 4/2, so the breve rest must be taught. The syllabus does not
   name the breve note. *Recommendation:* show both in one card of
   `g2-rhythm-02`, ask about them in multiple choice, never tap them.
3. **Semiquavers in 2/2, 3/2 and 4/2.** The engine beams a whole minim beat of
   semiquavers as one group of eight. *Recommendation:* beam semiquavers in
   fours (one group per crotchet), and keep quavers in fours (one group per
   minim beat), as the engine already does.
4. **Rests inside a dotted beat (6/8, 9/8, 12/8).** The engine accepts a
   quaver followed by a crotchet rest inside one beat. *Recommendation:* a
   crotchet rest may fill the first two quavers of a dotted beat, not the last
   two; the last two are two quaver rests. (The engine already accepts a
   crotchet rest then a quaver rest.)
5. **Dotted rests in simple time.** The engine accepts a dotted crotchet rest
   on beat 1 of 2/4, although its rest-filler never writes one.
   *Recommendation:* mark dotted rests in simple time as not standard at
   Grades 2 and 3 (crotchet rest plus quaver rest instead).
6. **Silent beats in triple time.** The engine applies your 3/4 rule (no
   two-beat rest; one rest per beat) to 3/2, 3/8 and 9/8 too: two minim rests
   in 3/2, two quaver rests in 3/8, two dotted crotchet rests in 9/8.
   *Recommendation:* yes, keep this everywhere.
7. **What we call "a beat" in compound time and in 2/2.** Generated feedback
   now counts one beat as the bottom number, so in 6/8 a dotted crotchet is
   "3 beats". *Recommendation:* in compound time count in quavers by name
   ("this bar holds 7 quavers but needs 6") and say "dotted crotchet beats"
   for the pulse; in 2/2, 3/2 and 4/2 say "minim beats"; in 3/8 "quaver
   beats".
8. **Name the "natural minor"?** ABRSM never asks for it. *Recommendation:*
   do not name it. Teach the relative minor through its key signature,
   then the harmonic minor; at Grade 3 describe melodic minor descending as
   "the notes of the key signature".
9. **The step from the 6th to the raised 7th in harmonic minor.**
   *Recommendation:* call it "a tone and a half (3 semitones)" at Grades 2 and
   3, and keep "augmented 2nd" for Grade 4 or 5, when interval types go
   beyond perfect, major and minor.
10. **Degree numbers in minor keys.** The engine's 7th degree is the raised
    one (G♯ in A minor). *Recommendation:* "which degree is this note?"
    accepts both G and G♯ as the 7th; "which note is the 7th degree?" in a
    minor key always names the form ("in A harmonic minor").
11. **Intervals above the tonic in minor keys (Grade 3).** The 6th and 7th
    differ between forms (F♯ minor: D or D♯, E or E♯). *Recommendation:*
    "write a minor 6th above F♯" and "name this interval" may use either
    form, because the quality is the point; the key is always named.
12. **Scale-writing conventions.** *Recommendation:* one octave, ascending
    and descending, in treble and bass clef, both with the key signature and
    with accidentals; minor scales with a key signature still show the raised
    notes as accidentals.
13. **Andantino.** It means "a little faster than andante" to most, slower
    to some. *Recommendation:* the glossary says "a little faster than
    andante (some composers mean a little slower)", and no question depends
    on the direction.
14. **4/8.** It appears among the Grade 2 sample answers but is not in the
    Grade 2 list. *Recommendation:* do not teach it; use it only as a wrong
    answer.
15. **Which triplets at Grade 2?** *Recommendation:* quaver triplets in
    crotchet beats (taught and tapped); crotchet triplets in minim beats and
    semiquaver triplets in quaver beats (read only); triplets with one rest
    inside; crotchet-and-quaver triplets (read only).
16. **Tapping at Grades 2 and 3.** Backlog item 6 asks whether semiquavers
    are already too hard to tap. *Recommendation:* tap quaver triplets at 72
    beats a minute or slower, compound rhythms at 50 to 66 dotted-crotchet
    beats a minute, and never tap demisemiquavers.
17. **Doubling and halving (rewrite a bar).** *Recommendation:* use only
    pairs that stay inside the syllabus: 2/4 and 2/2, 3/4 and 3/2, 4/4 and
    4/2, 3/8 and 3/4. No compound pairs (6/4 is not taught).
18. **Octave transposition in the same clef.** The syllabus asks only for
    treble to bass and back. *Recommendation:* use same-clef octaves in the
    explore and practice steps as a stepping stone, never in the mock.
19. **How far beyond two ledger lines (Grade 3)?** The stave edits to three.
    *Recommendation:* three ledger lines in every question, four only in read
    examples.
20. **US terms for the new glossary.** *Recommendation:* breve "double whole
    note", breve rest "double whole rest", demisemiquaver "thirty-second
    note", alla breve "cut time", tone and a half "step and a half", volta
    brackets "first and second endings", multi-bar rest "multimeasure rest".

Also still open from earlier (handover section 8), and relevant here: whether
terms lessons stay split (this plan assumes they do, at six words each), and
backlog item 5 (two ledger lines in Grade 1), which Grade 2 now covers
properly whatever you decide.

---

## Appendix A: new skill ids

These go into the tables of section 9 of the authoring guide (task A4).
Existing ids reused at Grades 2 and 3 keep their ids. Their descriptions
should drop "Grade 1" limits, for example `scales-keys.signature.read` becomes
"name a major key from its key signature".

| Skill id | The learner can |
| --- | --- |
| `rhythm.time.minim-beat` | read and count bars in 2/2, 3/2 and 4/2 |
| `rhythm.time.quaver-beat` | read and count bars in 3/8 |
| `rhythm.time.symbols` | read C as 4/4 and ¢ as 2/2 |
| `rhythm.time.rewrite-values` | rewrite a rhythm in notes of half or twice the value, with the matching time signature |
| `rhythm.time.compound` | read 6/8, 9/8 and 12/8: how many dotted beats, and what fills them |
| `rhythm.time.classify` | name a time signature as simple or compound, and duple, triple or quadruple |
| `rhythm.note-values.breve` | recognise the breve and the breve rest |
| `rhythm.note-values.triplet` | read triplets and say how long a triplet group lasts |
| `rhythm.note-values.demisemiquaver` | recognise demisemiquavers and their rest and exchange them for longer values |
| `rhythm.grouping.minim-and-quaver-beats` | beam notes and write rests correctly in 2/2, 3/2, 4/2 and 3/8 |
| `rhythm.grouping.compound` | beam notes and write rests correctly in compound time |
| `rhythm.perform.minim-beat` | tap rhythms against a minim pulse |
| `rhythm.perform.triplet` | tap rhythms that include triplets |
| `rhythm.perform.compound` | tap rhythms in compound time |
| `pitch.treble.two-ledger` | read and write notes up to two ledger lines above and below the treble stave |
| `pitch.bass.two-ledger` | read and write notes up to two ledger lines above and below the bass stave |
| `pitch.treble.many-ledger` | read notes more than two ledger lines from the treble stave |
| `pitch.bass.many-ledger` | read notes more than two ledger lines from the bass stave |
| `pitch.clefs.choose` | choose the clef that makes a written note a named pitch |
| `pitch.clefs.compare` | say which of two notes in different clefs sounds higher |
| `pitch.transpose.octave` | rewrite a melody an octave lower in bass clef or an octave higher in treble clef |
| `scales-keys.major.a` | write and play the scale of A major |
| `scales-keys.major.b-flat` | write and play the scale of B♭ major |
| `scales-keys.major.e-flat` | write and play the scale of E♭ major |
| `scales-keys.major.e` | write and play the scale of E major |
| `scales-keys.major.a-flat` | write and play the scale of A♭ major |
| `scales-keys.minor.relative` | find the relative minor of a major key, and the relative major of a minor key |
| `scales-keys.minor.harmonic` | write, play and recognise harmonic minor scales |
| `scales-keys.minor.melodic` | write, play and recognise melodic minor scales, up and down |
| `scales-keys.signature.read-minor` | name the minor key that a key signature belongs to |
| `scales-keys.key.identify` | say which key a melody is in, major or relative minor |
| `scales-keys.accidentals.needed` | find the notes that need an accidental when there is no key signature |
| `scales-keys.degrees.minor` | number the degrees of a minor scale, including the raised 7th |
| `intervals.quality.perfect` | recognise perfect 4ths, 5ths and octaves above the tonic |
| `intervals.quality.major-minor` | tell major from minor 2nds, 3rds, 6ths and 7ths above the tonic |
| `intervals.quality.write` | write the note a named interval above the tonic |
| `intervals.quality.hear` | hear the difference between major and minor, and recognise perfect intervals |
| `harmony.tonic-triad.minor` | build and recognise the tonic triad of a minor key |
| `terms.words.modifiers` | give the meaning of the small words that change other terms (*più, meno, con, senza, sempre, subito*) |
| `terms.signs.octave` | read the 8va sign |
| `terms.signs.bars-and-endings` | read volta brackets and multi-bar rests |
| `score-reading.passage.key-and-shape` | answer questions about a melody's key, degrees, bars and range |

## Appendix B: new glossary entries

Ids are the UK term in kebab-case. "Same" means no `us` field.

**Grade 2 (`content/glossary/2.json`)**

| Id | UK term | US |
| --- | --- | --- |
| `alla-breve` | alla breve | cut time |
| `common-time` | common time | same |
| `breve` | breve | double whole note |
| `breve-rest` | breve rest | double whole rest |
| `triplet` | triplet | same |
| `minor` | minor | same |
| `minor-key` | minor key | same |
| `relative-minor` | relative minor | same |
| `relative-major` | relative major | same |
| `harmonic-minor-scale` | harmonic minor scale | same |
| `tone-and-a-half` | tone and a half | step and a half (Q20) |
| `major-triad` | major triad | same |
| `minor-triad` | minor triad | same |
| `grave` | grave | Italian |
| `largo` | largo | Italian |
| `presto` | presto | Italian |
| `vivace` | vivace | Italian |
| `vivo` | vivo | Italian |
| `ritenuto` | ritenuto (riten., rit.) | Italian |
| `allargando` | allargando | Italian |
| `piu` | più | Italian |
| `meno` | meno | Italian |
| `piu-mosso` | più mosso | Italian |
| `meno-mosso` | meno mosso | Italian |
| `con` | con (col) | Italian |
| `e` | e (ed) | Italian |
| `ma` | ma | Italian |
| `senza` | senza | Italian |
| `non-troppo` | non troppo | Italian |
| `poco-a-poco` | poco a poco | Italian |
| `espressivo` | espressivo (espress.) | Italian |
| `grazioso` | grazioso | Italian |
| `alla-marcia` | alla marcia | Italian |
| `con-moto` | con moto | Italian |
| `fortepiano` | fp (fortepiano) | Italian |
| `tenuto` | tenuto | Italian |
| `staccatissimo` | staccatissimo | Italian |
| `semi-staccato` | semi-staccato (mezzo staccato) | same (Q1) |
| `strong-accent` | strong accent (marcato sign) | same (Q1) |

Note: the Term Blitz game builds an "Everything in Grade N" deck from each
glossary file automatically (`src/games/term-blitz/decks.ts`).

**Grade 3 (`content/glossary/3.json`)**

| Id | UK term | US |
| --- | --- | --- |
| `compound-time` | compound time | same |
| `demisemiquaver` | demisemiquaver | thirty-second note |
| `demisemiquaver-rest` | demisemiquaver rest | thirty-second rest |
| `transpose` | transpose (transposition) | same |
| `melodic-minor-scale` | melodic minor scale | same |
| `perfect-interval` | perfect (interval) | same |
| `major-interval` | major (interval) | same |
| `minor-interval` | minor (interval) | same |
| `ottava` | 8va (ottava) | same (Q1) |
| `volta-bracket` | first-time and second-time bars | first and second endings (Q1, Q20) |
| `multi-bar-rest` | multi-bar rest | multimeasure rest (Q1, Q20) |
| `andantino` | andantino | Italian (Q13) |
| `prestissimo` | prestissimo | Italian |
| `animato` | animato | Italian |
| `maestoso` | maestoso | Italian |
| `sostenuto` | sostenuto | Italian |
| `agitato` | agitato | Italian |
| `con-forza` | con forza | Italian |
| `energico` | energico | Italian |
| `pesante` | pesante | Italian |
| `risoluto` | risoluto | Italian |
| `marcato` | marcato (marc.) | Italian |
| `giocoso` | giocoso | Italian |
| `leggiero` | leggiero | Italian |
| `scherzando` | scherzando | Italian |
| `semplice` | semplice | Italian |
| `tranquillo` | tranquillo | Italian |
| `triste` | triste (tristamente) | Italian |
| `ben` | ben | Italian |
| `sempre` | sempre | Italian |
| `subito` | subito | Italian |
| `simile` | simile | Italian |
| `prima` | prima (primo) | Italian |
| `sforzando` | sforzando (sforzato, sf, sfz) | Italian |

"Italian" in the US column means `language: "it"` and no `us` field. None of
the new US forms causes the "a eighth note" problem of guide section 7, rule 4:
"a thirty-second note", "a double whole note" and "a step and a half" all read
correctly after "a".

### Owner rulings, 7 Dec 2026 (these override the recommendations above)

1. Signs by grade as proposed: C and ¢, staccatissimo, tenuto, semi-staccato and
   the strong accent at Grade 2; 8va, first- and second-time bars (volta) and
   multi-bar rests at Grade 3.
2. Breve at Grade 2: shown with its rest, never tapped.
3. Semiquavers in 2/2, 3/2, 4/2: beamed in fours, one group per crotchet.
4. In a dotted beat a crotchet rest may cover the first two quavers, not the last two.
5. Dotted rests in simple time: non-standard, never shown as correct.
6. Silent beats in 3/2, 3/8, 9/8: one rest per beat.
7. Counting wording: compound time "three quavers in each dotted crotchet beat";
   2/2 "minim beats".
8. CHANGED: natural minor IS included and taught (alongside harmonic and melodic).
9. CHANGED: the gap between the 6th and 7th notes of the harmonic minor is called
   "three semitones" (not "a tone and a half").
10. Minor 7th degree: accept either form when naming the degree; name the form
    when asking for the note.
11. Minor-key intervals: key always named; either form of the 6th and 7th accepted
    where both make sense.
12. Writing scales: one octave, ascending and descending, treble and bass, key
    signature or accidentals.
13. CHANGED: Andantino is taught simply as "slightly faster than andante" (no
    caveat about slower interpretations).
14. 4/8 only ever appears as a wrong answer.
15. Learners tap quaver triplets only; other triplets are read only.
16. Tapping speeds: triplets at 72 or slower, compound time 50 to 66, never
    demisemiquavers.
17. Doubling and halving only for 2/4-2/2, 3/4-3/2, 4/4-4/2, 3/8-3/4.
18. Same-clef octave transposition: practice only, not in the mock.
19. Up to three ledger lines in Grade 3 questions.
20. US terms as proposed, shown only to learners who switch to US terminology;
    UK names stay the default everywhere.
