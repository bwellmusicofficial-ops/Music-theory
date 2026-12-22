# Grades 4 and 5: curriculum and build plan

Written 22 December 2026 by the Phase 3 curriculum designer (Claude Opus 5.5) on
branch `claude/p3-design`, from `main` at `bc34422`. Nothing in the product
changes with this document. It is the plan that the Phase 3 build briefs should
be cut from, in the same shape as `docs/grades-2-3-plan.md`.

Contents: 1 What ABRSM asks for · 2 Unit and lesson map · 3 Gap analysis ·
4 Build tasks · 5 Questions for the owner · 6 Later Phase 3 work (sketches
only) · Appendix A: new skill ids · Appendix B: new glossary entries ·
Appendix C: what was engine-checked

**In one paragraph.** Grade 4 is 37 lessons in 12 units and Grade 5 is 35
lessons in 12 units: 72 in all, against the plan's "about 66". The extra six
come from instruments and voices, which the syllabus adds at these grades and
which the six-new-terms rule splits into ten short lessons (question 1 offers a
way to get down to 67). The engine already spells everything a Grade 5 learner
writes: all 30 keys, harmonic and melodic minor with double sharps, the
chromatic scale, every interval up to two octaves including augmented and
diminished, compound intervals, I, II, IV and V in all three positions in any
key, transposition by any interval, and the alto and tenor clefs. That was
checked by running it (Appendix C). The gaps are elsewhere. The rhythm engine
has no idea how 5/8 or 7/8 is grouped (it beams five quavers not at all and
accepts any rest pattern). Nothing can draw or play an ornament, a grace note,
a transposing instrument's part or a piano score on two staves; and Grade 4 and
5 papers are full of piano scores. The engine cannot name a chord with a
doubled note, cannot name a cadence, writes Roman numerals in a style ABRSM
does not use (lower case for minor chords), and cannot check whether a
learner's own chromatic scale is correctly spelled. Every pitch generator stops
at four sharps or flats and at treble and bass clef; every interval generator
measures from the tonic. Section 4 orders 53 build tasks in waves 1 to 7.
Section 5 asks the owner 30 questions, each with a recommended answer.

---

## 1. What ABRSM asks for at Grades 4 and 5

### 1.1 Sources and how they were read

The current syllabus is still **"The ABRSM Music Theory Syllabus from 2020"**,
Grades 1 to 5, in the qualification specification dated April 2023. At
Grades 4 and 5 the exam is online, lasts at most **2 hours**, and has seven
sections worth **10, 10, 15, 10, 10, 10 and 10** marks (75 in all); pass 50,
merit 60, distinction 65. The marking areas are rhythm; pitch and
transposition; keys and scales; intervals; triads and chords; terms, signs and
instruments; music in context.

| Source | Used for |
| --- | --- |
| ABRSM qualification specification, Music Theory Grades, April 2023: https://www.abrsm.org/sites/default/files/2023-09/Music%20Theory%20Qual%20Spec%20April%202023%20[2023%20rebrand].pdf | The Grade 4 and 5 content, the term lists, the time-signature and time-value rows, instruments and instrumental directions, exam format and marks |
| ABRSM Grade 5 sample paper (2020 syllabus), copy hosted by a school: https://www.stjosephs.uk.net/wp-content/uploads/2023/08/music-theory-grade-5-sample-paper-200722.pdf | What each Grade 5 section actually asks (section 1.4) |
| ABRSM *Discovering Music Theory* Grade 4 sample pages (contents list): https://cdn.shopify.com/s/files/1/0262/1597/2927/files/Discovering_Music_Theory_G4_sample_pages.pdf | How ABRSM's own workbook orders Grade 4 |
| Cross-check (not ABRSM): https://mymusictheory.com/exam-boards/abrsm/abrsm-grade-4-music-theory/ and https://mymusictheory.com/exam-boards/abrsm/abrsm-grade-5-music-theory/ | Confirms the Grade 4 and 5 topic lists |
| Cross-check (not ABRSM): https://mymusictheory.com/terms-and-symbols/musical-terms-grade-4-abrsm/ and https://hellomusictheory.com/learn/grade-5-performance-directions/ | Confirms the Grade 4 Italian and French and the Grade 5 Italian and German term lists word for word |
| Cross-check (not ABRSM): https://mymusictheory.com/scales-and-keys/chromatic-scales/ | The usual rules for a correctly written chromatic scale (question 9) |

**Limits of this research. Please read before relying on section 1.** As in
Phase 2, the ABRSM PDFs could only be read through a summarising web tool, not
page by page, and the official Grade 4 sample paper could not be found. The
topic lists came through clearly and agree with both cross-checks. The tables
at the back of the specification came through **without their grade columns**
in three places, so these placements are my best reading and are owner
question 2: (a) which grade the French terms and the German terms belong to
(read as French at Grade 4, German at Grade 5, which both cross-checks
confirm); (b) the instrumental directions (read as *pizz.*, *arco*, *con* and
*senza sordini*, up bow, down bow at **Grade 3**, and *una corda*, *tre corde*,
pedal signs, *m.s.* and *m.d.* at Grade 4: our Grade 3 teaches none of the
first group); (c) which instruments are Grade 4 and which Grade 5; (d) grace
notes and arpeggiation, read as Grade 5.

### 1.2 Grade 4 (adds to Grades 1 to 3)

| Topic | Grade 4 content (from the specification) |
| --- | --- |
| Rhythm | All simple and compound duple, triple and quadruple time signatures, with grouping of notes and rests. The time-signature row adds **4/8, 6/4, 9/4, 6/16, 9/16, 12/16** (12/4 and 2/8 are not listed). The **breve** and its rest, **double-dotted** notes and rests, and **duplets** (semiquaver, quaver and crotchet duplets). |
| Pitch | The **alto clef**, with notes in the Grade 4 keys; the same pitch in treble, alto and bass; octave transposition between treble or bass and alto, and back. **Double sharps and double flats** and their cancellation. **Enharmonic equivalents.** |
| Keys and scales | All major and minor keys up to **five sharps or flats** (adds B and D♭ major, G♯ and B♭ minor), both minor forms. **Technical names** of the degrees (tonic, supertonic, mediant, subdominant, dominant, submediant, leading note). Construction of the **chromatic scale**. |
| Intervals | All intervals up to an octave **between any two diatonic notes** in the Grade 4 keys (not only above the tonic), so augmented and diminished intervals arrive. |
| Chords | Root-position **triads on I, IV and V** in any Grade 4 key; root-position **chords** on the same degrees (spread and doubled, as in a piano or choir score), using the harmonic minor. |
| Terms, signs, instruments | Ornaments: recognise and name **trill, (upper) turn, upper mordent, lower mordent, acciaccatura, appoggiatura**. Italian: *affettuoso, alla breve, amabile, appassionato, assai, come prima, comodo (tempo comodo), con brio, deciso, larghetto, mesto, misterioso, ritmico, rubato (tempo rubato), stringendo*. French: *animé, douce, lent, modéré, retenu, vite*. Instruments: **standard orchestral instruments** (violin, viola, cello, double bass; flute, oboe, clarinet, bassoon; trumpet, horn, trombone, tuba; timpani, side drum, bass drum, cymbals). Instrumental directions (provisional, Q2): *una corda, tre corde*, pedal signs, *m.s., m.d.* |
| Music in context | Questions about a passage, which may include simple questions about orchestral instruments. |

We already teach the breve and breve rest (Grade 2, owner ruling 2) and *alla
breve* (Grade 2 glossary). Grade 4 revisits them; they are not new terms here.

### 1.3 Grade 5 (adds to Grades 1 to 4)

| Topic | Grade 5 content (from the specification) |
| --- | --- |
| Rhythm | **Irregular time signatures 5/4, 7/4, 5/8, 7/8**, with grouping of notes and rests. **Irregular divisions** of simple time values: the time-values row lists the **quintuplet** and **sextuplet**. |
| Pitch | The **tenor clef**; notes in all four clefs in the Grade 5 keys; **octave transposition of a simple melody from any clef to any other**. **Transposition to and from concert pitch** of a short melody for an instrument **in B♭, A or F**, with the interval given in the question. |
| Keys and scales | All major and minor keys up to **six sharps or flats** (adds F♯ and G♭ major, D♯ and E♭ minor). |
| Intervals | **All simple and compound intervals from any note.** |
| Chords | **Root position, first inversion and second inversion of I, II, IV and V** in any Grade 5 key. **Choosing suitable chords at cadence points** of a simple melody in **C, G, D or F major**. **Perfect, plagal and imperfect cadences** in C, G, D or F major. |
| Terms, signs, instruments | Italian: *a niente, ad libitum (ad lib.), attacca, cantando, con dolore, con spirito, doloroso, largamente, morendo, perdendosi, quasi, rinforzando (rf, rfz, rinf.), smorzando (smorz.), sonoro, sotto voce*. German: *langsam, lebhaft, mässig, ruhig, schnell, traurig*. Ornaments: recognise them, and **replace written-out ornamentation with the sign** (not the reverse). Voices: **soprano, mezzo-soprano, alto, tenor, baritone, bass** and their broad ranges. Instruments: names, the **clefs** they read, families, and **how each makes its sound** (single and double reed, definite and indefinite pitch, transposing or not); the table adds harp, piccolo, cor anglais, piano, celesta, xylophone, marimba, glockenspiel, vibraphone, tubular bells, triangle, tambourine, castanets, tam-tam. Arpeggiation (provisional, Q2). |
| Music in context | General musical observation applying everything above to real music. |

### 1.4 What the Grade 5 sample paper asks (as a check on scope)

| Section (marks) | Questions |
| --- | --- |
| 1 Rhythm (10) | Choose the time signature of three bars; tick the bar that is a 12/8 bar rewritten in simple time; which time signature has dotted-quaver beats; how many crotchets in a breve; which bar of 9/4 is grouped correctly; tick or cross each rest in a 3/4 bar |
| 2 Pitch (10) | Name a note; choose its enharmonic equivalent; **tick or cross the key signature and each note of a 6/8 melody for clarinet in A transposed to concert pitch**; true or false comparing three bars an octave apart |
| 3 Keys and scales (15) | Key signatures of B major and E♭ minor; name the key of three melodies; complete B♭ harmonic minor (6th and 7th degrees); **choose the clef that makes each of three scales a minor scale**; is each chromatic scale correctly written (on C, on E♭); is this note the leading note of B major, the subdominant of A minor, the submediant of F♯ minor |
| 4 Intervals (10) | Name three intervals (options include major 10th, compound diminished 5th, augmented 11th, major 9th, minor 10th); circle the type of three; **write a note above a given note**: compound perfect 5th, minor 7th, augmented 12th, minor 3rd |
| 5 Chords (10) | **Write I, II, IV or V in five boxes under a 3/4 melody with two cadences**; name two cadences (D major, F major) as perfect, plagal or imperfect; **name three marked chords in a C minor keyboard passage** (options like Ic, Vb, IVb) |
| 6 Terms, signs, instruments (10) | Meanings of *morendo*, *largamente*, *mesto*; name two ornaments; five true-or-false statements about flute and bassoon, trumpet, cymbals, horn, mezzo-soprano and soprano |
| 7 Music in context (10) | A two-stave piano piece in three sharps: compare bars an octave apart; five true-or-false statements (articulation, the final chord as the subdominant of F♯ minor, the largest left-hand interval, the highest note, a diminuendo); which instrument could play a phrase at the same pitch; how many times the mediant appears in the left hand; bar numbers |

Three consequences for the platform: questions show **piano scores on two
staves**; they use ABRSM's **upper-case Roman numerals with b and c** (Ic, Vb,
IVb); and several ask the learner to **tick or cross every note** of a
transposition, which our `spot-mistake` and `find-in-passage` types can
already express once they can show the passage.

---

## 2. Unit and lesson map

### 2.1 How it follows Grades 1 to 3

- Grades 2 and 3 have 25 and 26 lessons in 8 units each. Lessons introduce at
  most six new terms, list one to four skills, and teach one idea. The units
  below keep that granularity.
- Unit ids carry on Grade 3's numbering: `rhythm-7` follows `rhythm-6`,
  `pitch-4` follows `pitch-3`, `scales-6` follows `scales-5`, `harmony-4`
  follows `harmony-3`, `terms-4` follows `terms-3`, `reading-3` follows
  `reading-2`. Two new unit names, `instruments-1` and `instruments-2`, hold
  the instrument lessons; their lessons are in the `terms` strand (Q26), as
  ABRSM's own section is "terms, signs and instruments".
- Lesson ids follow the guide: `g4-<strand>-<nn>-<slug>`.
- Every lesson is written as a draft (`"status": "draft"`) and needs the
  owner's review (CLAUDE.md rule 4). Each new unit needs a title in
  `src/progress-view/titles.ts`.
- **Why 37 and 35, not 33:** instruments and voices bring about 50 new names
  across the two grades; at six a lesson that is ten lessons. The term lists
  bring 41 new words (four lessons a grade). Harmony at Grade 5 (supertonic,
  two inversions, naming chords in a score, three cadences, choosing chords)
  is eight separate ideas. Question 1 offers a way to bring the total down to
  67.

### 2.2 Key to the tables

**Question types:** as in the Grade 2-3 plan: MC `multiple-choice`, MU
`match-up`, ORD `ordering`, NOS `note-on-stave`, KB `play-keyboard`, TAP
`tap-rhythm`, EAR `by-ear`, CB `complete-bar`, SM `spot-mistake`, PBL
`place-bar-lines`, FB `fix-beaming`, WKS `write-key-signature`, FIP
`find-in-passage`, PN `place-notes`; plus **LE `label-events` (new type, tasks
A2 and B8)**: the learner gives each marked note or chord a label from a short
list (I, II, IV, V; an interval name; a technical name).

**Generators:** a plain name is an existing generator used as it is. **(ext)**
is an existing generator extended by a build task in section 4; **(new)** is a
new generator; the task is in brackets, for example `key-facts` (ext, C3).
"Authored" means written by the lesson author, not generated.

**Skills:** prerequisites first, then the lesson's skills; new skills are
**bold** and described in Appendix A. **Terms:** UK term, then the US form
where it differs; every new glossary entry is in Appendix B. "Pending Qn"
marks something that waits for an owner ruling.

**Grand stave** below means a read-only piano score on two staves joined by a
brace (task A1 contract, B3 drawing, B4 sound). Learners never write on two
staves in Phase 3.

### 2.3 Grade 4 (37 lessons)

#### Unit `rhythm-7`: More time signatures (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms (UK / US) |
| --- | --- | --- | --- | --- | --- |
| `g4-rhythm-01-six-four-and-nine-four` *6/4 and 9/4* | Feel two and three dotted-minim beats, each split into three crotchets, and see that 6/4 is 6/8 with the values doubled. | `rhythm.time.compound`, `rhythm.time.rewrite-values` | **`rhythm.time.dotted-minim-beat`**, `rhythm.time.classify`, `rhythm.perform.compound` | TAP `tap-note-values` (ext, C1a: 6/4 at a slow dotted-minim pulse, pending Q5); EAR (6/4 or 3/2 at the same speed, authored); MC `count-beats` (ext, C1b: `meaning` and `metre` for 6/4, 9/4); CB `complete-the-bar` (ext, C1a) | none (dotted-minim beat in words) |
| `g4-rhythm-02-sixteen-time` *6/16, 9/16 and 12/16* | Read compound time with a dotted-quaver beat and match it to the 8 version with values halved. | the lesson above | **`rhythm.time.dotted-quaver-beat`**, `rhythm.time.classify` | MC `count-beats` (ext); MU (6/8 to 6/16 and the like, authored); CB `complete-the-bar` (ext); SM `spot-the-bar` (ext, C1a) | none |
| `g4-rhythm-03-four-eight-and-every-time-signature` *4/8, and naming any time signature* | Read 4/8, then name every Grade 4 time signature as simple or compound and duple, triple or quadruple, and work it out from a bar. | the two above, `rhythm.time.quaver-beat` | `rhythm.time.quaver-beat`, `rhythm.time.classify`, `rhythm.time.identify` | MC `count-beats` (ext: `fits` across all Grade 4 signatures); MU (signature to name); PBL `place-bar-lines` (ext) | none (4/8 taught here, Q4) |
| `g4-rhythm-04-grouping-in-the-new-time-signatures` *Grouping in the new time signatures* | Beam notes and write rests the standard way in 4/8, 6/4, 9/4 and the 16 signatures. | the three above, `rhythm.grouping.compound` | **`rhythm.grouping.new-metres`** | FB `fix-beaming` (ext, C1b); MC (which rests, authored); SM (rests correct or not, authored, as the sample paper's tick-or-cross); CB `complete-the-bar` (ext, `checkGrouping`) | none (rest rules pending Q6) |

#### Unit `rhythm-8`: Double dots and duplets (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-rhythm-05-double-dotted-notes` *Double dots* | Read a double-dotted note or rest, say how long it lasts, and complete the beat after it. | `rhythm.note-values.dotted`, `rhythm.note-values.breve` | **`rhythm.note-values.double-dotted`**, `rhythm.note-values.compare` | MC `choose-note-value` (ext, C1b: `dots: 2`); MC `count-beats` (ext: `exchange`, "how many semiquavers in a double-dotted crotchet"); CB `complete-the-bar` (ext: double-dotted values in the pool); EAR (dotted or double-dotted, authored); MC (how many crotchets in a breve, authored, from the sample paper) | double-dotted note |
| `g4-rhythm-06-duplets` *Duplets* | Fit two notes into a dotted beat and hear them as a "2 against 3". | `rhythm.time.compound`, `rhythm.note-values.triplet` | **`rhythm.note-values.duplet`**, **`rhythm.perform.duplet`** (pending Q5) | TAP `tap-note-values` (ext, C1a: quaver duplets in 6/8 as one unit; B5); EAR (two or three in the beat); MC `count-beats` (ext: duplet group lengths); CB (authored, a duplet palette) | duplet |
| `g4-rhythm-07-duplets-and-triplets` *Same music, simple or compound* | Rewrite a compound bar in simple time with triplets, and a simple bar in compound time with duplets. | the two above, `rhythm.time.rewrite-values` | **`rhythm.time.rewrite-metre`** | MC `rewrite-metre` (new, C1b: passage options, as sample Q1.2); EAR (the two versions sound the same); MC `count-beats` | none (pairs pending Q7) |

#### Unit `pitch-4`: The alto clef (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-pitch-01-the-alto-clef` *The alto clef* | Find middle C on the middle line and read notes around it. | `pitch.clefs.same-note`, `pitch.treble.two-ledger` | **`pitch.alto.read`**, **`pitch.alto.write`** | NOS `name-note-on-stave` (ext, C2: `clef: 'alto'`, identify and place); KB `play-written-note` (ext, C2); ORD (low to high in alto) | C clef; alto clef (no memory aid: owner ruling, "do not invent others"; count from middle C) |
| `g4-pitch-02-same-note-three-clefs` *The same note in three clefs* | Write a note at the same pitch in treble, alto or bass, and choose the clef that makes a note a named pitch. | the above | `pitch.clefs.same-note`, `pitch.clefs.choose`, `pitch.clefs.compare` | MC `same-note-other-clef` (ext, C2: alto); MC `choose-clef` (ext, C2: alto); PN (write it in the other clef, `same-note-other-clef` write mode, ext) | none |
| `g4-pitch-03-alto-octave-transposition` *An octave up or down, in and out of alto* | Rewrite a melody an octave higher or lower between treble or bass and alto. | the above, `pitch.transpose.octave` | `pitch.transpose.octave`, `pitch.alto.write` | MC `octave-transpose` (ext, C2: alto pairs); PN `octave-transpose` write mode (ext); SM (one wrong note, authored) | none |

#### Unit `pitch-5`: Double sharps, double flats and enharmonics (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-pitch-04-double-sharps-and-double-flats` *Double sharps and double flats* | Read 𝄪 and 𝄫, find them on the keyboard, and cancel them correctly. | `pitch.accidentals.read`, `pitch.accidentals.bar-rule` | **`pitch.accidentals.double`** | NOS `name-note-on-stave` (ext, C2: accidentals ±2; B5); KB `play-written-note` (ext); MC `accidental-lasts` (ext, C2: after F𝄪, which sign makes F♯; pending Q10); SM (wrong cancellation, authored) | double sharp; double flat |
| `g4-pitch-05-enharmonic-equivalents` *Same sound, different name* | Give the enharmonic equivalent of a note, including double sharps and flats. | the above | **`pitch.enharmonic.equivalent`** | MC `enharmonic` (new, C2); KB (play both spellings, authored); MU (pairs); EAR (same or different, authored) | enharmonic (enharmonic equivalent) |

#### Unit `scales-6`: Keys to five sharps and flats (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-scales-keys-01-b-major-and-d-flat-major` *B major and D♭ major* | Build the two keys with five sharps and five flats and write their signatures in three clefs. | `scales-keys.major.e`, `scales-keys.major.a-flat`, `pitch.alto.read` | **`scales-keys.major.b`**, **`scales-keys.major.d-flat`**, `scales-keys.signature.write` | KB `play-scale-or-triad` (ext, C3: `maxSignature: 5`); WKS `write-key-signature` (ext, C3: alto clef); SM `spot-scale-note` (ext); MC `key-facts` (ext); PN `scale-complete` (ext) | none |
| `g4-scales-keys-02-g-sharp-and-b-flat-minor` *G♯ minor and B♭ minor* | Build the relative minors of B and D♭ major in every form, including the double sharp in G♯ minor. | the above, `pitch.accidentals.double`, `scales-keys.minor.melodic` | **`scales-keys.minor.five-or-six`**, `scales-keys.minor.relative` | KB `play-scale-or-triad` (ext); SM `spot-scale-note` (ext: two faults); PN `scale-complete` (ext: 6th and 7th blanks, as sample Q3.4); MC `key-facts` (ext) | none |
| `g4-scales-keys-03-technical-names` *Tonic to leading note* | Name every degree by its technical name in major and minor keys. | `scales-keys.degrees.number`, `scales-keys.degrees.minor` | **`scales-keys.degrees.technical-names`** | MC `key-facts` (ext, C3: `ask: 'technical-name'` and `'note-for-name'`, as sample Q3.7); FIP (find the subdominant, authored); MU (degree to name); ORD (degrees 1 to 7) | supertonic; mediant; subdominant; dominant; submediant; leading note / leading tone |

#### Unit `scales-7`: The chromatic scale (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-scales-keys-04-the-chromatic-scale` *Every semitone* | Hear and play a scale of twelve semitones, and write one from any note using sharps going up and flats coming down. | `pitch.steps.semitone`, `pitch.enharmonic.equivalent` | **`scales-keys.chromatic.build`** | KB `play-scale-or-triad` (ext, C3: `chromatic`, 13 notes as two questions: KB holds 8); EAR (chromatic or major, authored); PN `chromatic-scale` (new, C3: complete a chromatic scale, 11 blanks) | chromatic scale |
| `g4-scales-keys-05-is-this-chromatic-scale-right` *Spelling a chromatic scale* | Decide whether a written chromatic scale is correct, and find the faults. | the above | **`scales-keys.chromatic.check`** | MC `chromatic-scale` (new, C3: true or false, as sample Q3.6); SM `chromatic-scale` (new: tap the wrongly spelled note); PN `chromatic-scale` (new, starting on a flat or sharp) | none (rules pending Q9) |

#### Unit `harmony-4`: Intervals between any two notes (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-intervals-01-intervals-between-two-notes` *Not only from the tonic* | Name the interval between any two notes of a key (perfect, major, minor), including the minor 2nd. | `intervals.quality.major-minor`, `intervals.quality.perfect` | **`intervals.any.name`** | MC `interval-name` (new, C4: `within: 'key'`); LE (name the marked intervals in a melody, `interval-name` LE mode, new); EAR `major-or-minor-by-ear` (ext: minor 2nd) | none |
| `g4-intervals-02-augmented-and-diminished` *Augmented and diminished* | Hear and name the augmented 4th and diminished 5th, and see that one semitone more or less than perfect or major changes the name. | the above | **`intervals.quality.augmented-diminished`**, `intervals.quality.hear` | MC `interval-quality` (ext, C4: five types, any lower note); MC `interval-name` (new); EAR (augmented 4th or perfect 5th, authored) | augmented (interval); diminished (interval) |
| `g4-intervals-03-intervals-in-minor-keys` *The intervals of the harmonic minor* | Name the augmented 2nd between the 6th and raised 7th, and the diminished 7th from the leading note. | the above, `scales-keys.minor.harmonic` | `intervals.any.name`, `intervals.quality.augmented-diminished` | MC `interval-name` (new: minor keys); SM `spot-scale-note` (ext: "the augmented 2nd is between which notes"); KB (authored) | none (the "three semitones" of ruling 9 gets its interval name, Q12) |
| `g4-intervals-04-writing-intervals` *Writing any interval* | Write the note a named interval above a given note, within the key and with augmented and diminished. | the three above | **`intervals.any.write`** | PN `interval-write` (ext, C4: any lower note, five types); NOS `interval-place` (ext); MC `interval-quality` | none |

#### Unit `harmony-5`: Primary triads and chords (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-harmony-01-primary-triads` *I, IV and V* | Build and name the triads on the tonic, subdominant and dominant of a major key, and hear them. | `harmony.tonic-triad.build`, `scales-keys.degrees.technical-names` | **`harmony.primary.build`**, **`harmony.primary.identify`** | PN `triad-complete` (ext, C5: degrees 4 and 5); MC `chord-name` (new, C5: `degrees: [1,4,5]`, root position); KB `play-scale-or-triad` (ext: `triad` on any degree); EAR (I, IV or V after a tonic chord, authored) | root; root position; primary triad (Roman numeral explained in words; style pending Q14) |
| `g4-harmony-02-primary-triads-in-minor-keys` *I, IV and V in a minor key* | Build the primary triads of a minor key with the raised 7th, and see why V is major. | the above, `scales-keys.minor.harmonic` | `harmony.primary.build`, `harmony.primary.identify` | PN `triad-complete` (ext: minor, G♯ minor's V has F𝄪); MC `chord-name` (new: minor); KB (ext); EAR `major-or-minor-by-ear` (ext: V major or minor) | none |
| `g4-harmony-03-chords-on-two-staves` *Chords in a piano score* | Recognise I, IV and V when the notes are spread over two staves and one is doubled. | the above | **`harmony.chords.spread`** | MC `chord-name` (new: `layout: 'keyboard'` on a grand stave); FIP (find the V chord, authored, grand stave); EAR (authored) | none (doubling conventions pending Q16) |

#### Unit `terms-4`: Ornaments (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-terms-01-trills-and-turns` *Trills and turns* | Hear and name the trill and the turn, and see their signs. | `terms.articulation.signs` | **`terms.ornaments.recognise`** | EAR (needs B2, B3, B4: ornaments sound; pending Q20); MC `ornament-name` (new, C7); MU (sign to name) | ornament; trill; turn |
| `g4-terms-02-mordents-and-grace-notes` *Mordents and grace notes* | Hear and name the upper and lower mordent, the acciaccatura and the appoggiatura. | the above | `terms.ornaments.recognise` | EAR (needs B2 to B4); MC `ornament-name` (new); MU; SM (the sign that does not match the sound, authored) | upper mordent; lower mordent; acciaccatura; appoggiatura |

#### Unit `terms-5`: Italian and French terms (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-terms-03-feelings` *Tender, passionate, sad* | Hear and name five words for feeling. | `terms.expression.italian` | `terms.expression.italian` | EAR (authored); MU; MC `term-meaning` | affettuoso, amabile, appassionato, mesto, misterioso |
| `g4-terms-04-character` *With vigour, decisively, in rhythm* | Hear and name words for character, and *assai* and *come prima*. | `terms.words.modifiers` | `terms.expression.italian`, `terms.words.modifiers` | EAR; MU; MC `term-meaning`; ORD (build a phrase, authored) | con brio, deciso, ritmico, assai, come prima |
| `g4-terms-05-time-and-freedom` *Pushing on and stealing time* | Hear and name *stringendo* and *rubato*, and read *larghetto* and *tempo comodo*. | `terms.tempo.italian` | `terms.tempo.italian` | EAR (needs B2/B4: *stringendo* as a gradual speeding; *rubato* authored as small tempo changes, Q24); ORD (largo, larghetto, andante); MU; MC `term-meaning` | larghetto, stringendo, rubato (tempo rubato), tempo comodo (alla breve revisited) |
| `g4-terms-06-french-terms` *French words* | Read the six French words and match them to the Italian ones learners know. | `terms.tempo.italian`, `terms.expression.italian` | **`terms.expression.french`** | MU (French to Italian: *lent* to *lento*, *vite* to *presto*, *retenu* to *ritenuto*); MC `term-meaning`; EAR (authored) | animé, douce, lent, modéré, retenu, vite |

#### Unit `instruments-1`: The orchestra (5 lessons, strand `terms`)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g4-terms-07-the-orchestra-and-the-strings` *The orchestra and its strings* | Know the four families and the four string instruments from highest to lowest. | none | **`terms.instruments.families`** | MC `instrument-facts` (new, C7, from the A6 data); ORD (violin to double bass by range); MU (instrument to family); EAR (pending Q23) | orchestra; strings; violin; viola; cello; double bass |
| `g4-terms-08-woodwind` *Woodwind* | Know the four woodwind instruments, highest to lowest. | the above | `terms.instruments.families` | MC `instrument-facts` (new); ORD; MU | woodwind; flute; oboe; clarinet; bassoon |
| `g4-terms-09-brass` *Brass* | Know the four brass instruments, highest to lowest. | the above | `terms.instruments.families` | MC `instrument-facts`; ORD; MU | brass; trumpet; horn / French horn; trombone; tuba |
| `g4-terms-10-percussion` *Percussion* | Know the four Grade 4 percussion instruments and which can play tunes. | the above | `terms.instruments.families` | MC `instrument-facts`; MU | percussion; timpani; side drum / snare drum; bass drum; cymbals |
| `g4-terms-11-playing-directions` *Bows, mutes and pedals* (pending Q2) | Read the words that tell string players and pianists how to play. | the above | **`terms.instruments.directions`** | MU; MC `term-meaning`; FIP (find the *una corda*, authored, grand stave) | pizzicato (pizz.); arco; con sordino (senza sordino); una corda, tre corde; Ped. (pedal mark); m.d., m.s. |

#### Unit `reading-3`: Music in context (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms (UK / US) |
| --- | --- | --- | --- | --- | --- |
| `g4-score-reading-01-reading-a-piano-score` *Reading two staves at once* | Find bars, hands, chords and signs in a short piano score. | `pitch.treble.two-ledger`, `pitch.bass.two-ledger`, `harmony.chords.spread` | **`score-reading.piano.read`** | FIP (authored, grand stave); MC (true or false, authored); EAR (which bar, authored) | grand stave / grand staff; brace |
| `g4-score-reading-02-music-in-context` *A Grade 4 piece* | Answer questions about one piece: key, time, intervals, chords, ornaments and which instrument could play a line. | all of Grade 4 | `score-reading.passage.find-features`, `score-reading.passage.key-and-shape`, `score-reading.piano.read` | FIP; MC (authored); MC `key-facts` (ext: `melody-key`); EAR | none |

### 2.4 Grade 5 (35 lessons)

#### Unit `rhythm-9`: Irregular time (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-rhythm-01-five-four-and-seven-four` *Five and seven crotchet beats* | Feel 5/4 as 3 + 2 or 2 + 3 and 7/4 as groups of 2, 3 and 4. | `rhythm.time.classify` | **`rhythm.time.irregular`**, **`rhythm.perform.irregular`** (pending Q5) | TAP `tap-note-values` (ext, C1a: irregular, the click accents each group; B5); EAR (3 + 2 or 2 + 3, authored); MC `count-beats` (ext: `fits` with 5/4, 7/4); CB `complete-the-bar` (ext) | irregular time (irregular time signature); quintuple, septuple in words only (Q8) |
| `g5-rhythm-02-five-eight-and-seven-eight` *5/8 and 7/8* | Read quaver groups of 2 and 3 in 5/8 and 7/8 from the beaming. | the above | `rhythm.time.irregular`, `rhythm.perform.irregular` | TAP (ext); EAR; MC `count-beats` (ext: the grouping from beams); SM `spot-the-bar` (ext) | none |
| `g5-rhythm-03-grouping-in-irregular-time` *Grouping in irregular time* | Beam and write rests so the groups are clear, and add bar lines and time signatures. | the two above | **`rhythm.grouping.irregular`**, `rhythm.time.add-bar-lines` | FB `fix-beaming` (ext, C1b: irregular groups from B1); PBL `place-bar-lines` (ext); MC (which rests, authored); CB `complete-the-bar` (ext) | none (groupings pending Q8) |

#### Unit `rhythm-10`: Irregular divisions (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-rhythm-04-quintuplets-and-sextuplets` *Five and six in the time of four* | Read quintuplets and sextuplets and say how long each group lasts. | `rhythm.note-values.triplet`, `rhythm.note-values.duplet` | **`rhythm.note-values.irregular-divisions`** | MC `count-beats` (ext: tuplet lengths); MC `choose-note-value`; EAR (four or five in the beat, authored); FIP (find the quintuplet) | quintuplet; sextuplet; irregular division (tuplet) |
| `g5-rhythm-05-every-time-signature` *Any time signature* | Work out any time signature from Grades 1 to 5 from a bar, including dotted-quaver beats, and rewrite between simple and compound. | the lessons above, `rhythm.time.rewrite-metre` | `rhythm.time.identify`, `rhythm.time.classify`, `rhythm.time.rewrite-metre` | MC `count-beats` (ext: `fits` across every taught signature); MC `rewrite-metre` (new); SM `spot-the-bar` (ext) | none |

#### Unit `pitch-6`: The tenor clef and four clefs (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-pitch-01-the-tenor-clef` *The tenor clef* | Find middle C on the fourth line and read notes around it. | `pitch.alto.read` | **`pitch.tenor.read`**, **`pitch.tenor.write`** | NOS `name-note-on-stave` (ext: `tenor`); KB `play-written-note` (ext); MC `same-note-other-clef` (ext: alto and tenor) | tenor clef |
| `g5-pitch-02-four-clefs` *Any clef to any clef* | Write a note or a melody an octave higher or lower in any other clef, and choose the clef that makes notes a scale. | the above, `pitch.transpose.octave` | `pitch.clefs.same-note`, `pitch.transpose.octave`, `pitch.clefs.choose` | MC `octave-transpose` (ext: any pair of clefs); PN `octave-transpose` (ext); MC `choose-clef` (ext, C2: `ask: 'scale'`, as sample Q3.5); MC (three bars at the same pitch or not, authored, sample Q2.4) | none |

#### Unit `pitch-7`: Transposing instruments (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-pitch-03-instruments-in-b-flat` *Why a clarinet's C sounds B♭* | Understand written and concert pitch for an instrument in B♭, and work out the sounding note. | `intervals.any.name`, `terms.instruments.families` | **`pitch.transpose.instrument`** | MC `instrument-transpose` (new, C6: one note, B♭); EAR (written C on a B♭ instrument sounds the B♭ below, needs B4); KB (authored) | transposing instrument; concert pitch |
| `g5-pitch-04-instruments-in-a-and-f` *Instruments in A and F* | Do the same for clarinet in A (a minor 3rd) and horn and cor anglais in F (a perfect 5th). | the above | `pitch.transpose.instrument` | MC `instrument-transpose` (new: A, F); MU (instrument to interval) | none |
| `g5-pitch-05-transposing-a-melody` *Transposing a melody* | Transpose a short melody to or from concert pitch with its new key signature, and check a transposition note by note. | the two above, `scales-keys.signature.write` | `pitch.transpose.instrument`, **`pitch.transpose.instrument-key`** | SM `instrument-transpose` (new: tick or cross every note and the key signature, as sample Q2.3); PN `instrument-transpose` write mode (new, after B6 extensions); MC (the new key signature) | none (key limits pending Q21) |

#### Unit `scales-8`: Keys to six sharps and flats (3 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-scales-keys-01-f-sharp-and-g-flat-major` *F♯ major and G♭ major* | Build two keys that sound the same and are written differently. | `scales-keys.major.b`, `scales-keys.major.d-flat`, `pitch.enharmonic.equivalent` | **`scales-keys.major.f-sharp`**, **`scales-keys.major.g-flat`**, **`scales-keys.key.enharmonic`** | KB (ext, `maxSignature: 6`); WKS (works in treble, bass, alto, tenor); SM `spot-scale-note` (ext); MC `key-facts` (ext: `ask: 'enharmonic-key'`) | enharmonic keys in words |
| `g5-scales-keys-02-d-sharp-and-e-flat-minor` *D♯ minor and E♭ minor* | Build their relative minors in every form, with the double sharp in D♯ minor. | the above, `scales-keys.minor.five-or-six` | `scales-keys.minor.five-or-six`, `scales-keys.minor.relative` | KB (ext); SM (ext); PN `scale-complete` (ext); MC `key-facts` (ext) | none |
| `g5-scales-keys-03-keys-in-any-clef` *Keys and scales in four clefs* | Name the key of a melody in any Grade 5 key and clef, and write scales and key signatures in alto and tenor. | the two above, `pitch.tenor.read` | `scales-keys.key.identify`, `scales-keys.signature.write`, `pitch.clefs.choose` | MC `key-facts` (ext: `melody-key` up to six); WKS (alto, tenor); PN `scale-complete` (ext: alto and tenor); MC `choose-clef` (ext: `ask: 'scale'`) | none |

#### Unit `harmony-6`: Compound intervals (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-intervals-01-compound-intervals` *Bigger than an octave* | Name intervals larger than an octave, both as 9th, 10th, 11th... and as "compound" simple intervals. | `intervals.any.name` | **`intervals.compound.name`** | MC `interval-name` (ext: `compound: true`); LE (name the marked intervals, `interval-name`); EAR (simple or compound, authored) | compound interval; simple interval (naming pending Q13) |
| `g5-intervals-02-intervals-from-any-note` *Any interval from any note* | Name and write every simple and compound interval above any note. | the above, `intervals.any.write` | `intervals.any.name`, **`intervals.compound.write`** | PN `interval-write` (ext: compound, any lower note, as sample Q4.3); MC `interval-quality` (ext); MC `interval-name` (ext) | none |

#### Unit `harmony-7`: Chords and inversions (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-harmony-01-the-supertonic-chord` *The chord on II* | Add II to I, IV and V, in major and minor keys. | `harmony.primary.build` | **`harmony.chords.supertonic`** | PN `triad-complete` (ext: degree 2); MC `chord-name` (ext: `degrees: [1,2,4,5]`); KB (ext) | none (II in minor pending Q15) |
| `g5-harmony-02-first-inversion` *First inversion* | Put the 3rd in the bass and name the chord Ib, IIb, IVb or Vb. | the above | **`harmony.inversions.first`** | MC `chord-name` (ext: inversion 1); PN `triad-complete` (ext: inversions); EAR (root or first inversion, authored); KB | inversion; first inversion |
| `g5-harmony-03-second-inversion` *Second inversion* | Put the 5th in the bass and name the chord Ic, IIc, IVc or Vc. | the above | **`harmony.inversions.second`** | MC `chord-name` (ext: inversion 2); PN `triad-complete` (ext); KB | second inversion |
| `g5-harmony-04-naming-chords-in-a-score` *Naming chords in a piano score* | Name a chord on two staves by its numeral and position, in major and minor keys. | the three above, `harmony.chords.spread` | **`harmony.chords.name-in-score`** | MC `chord-name` (ext: grand stave, as sample Q5.3); LE `chord-name` LE mode (name every marked chord); FIP (find the Ic, authored) | none |

#### Unit `harmony-8`: Cadences (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms (UK / US) |
| --- | --- | --- | --- | --- | --- |
| `g5-harmony-05-the-perfect-cadence` *The perfect cadence* | Hear V to I as a full stop, and find it at the end of a phrase in C, G, D or F major. | `harmony.primary.identify` | **`harmony.cadences.perfect`**, **`harmony.cadences.hear`** | EAR `cadence-name` (new, C5: by ear, perfect or not); MC `cadence-name` (new); KB (play V then I, authored) | cadence; perfect cadence / authentic cadence |
| `g5-harmony-06-plagal-and-imperfect-cadences` *Plagal and imperfect cadences* | Hear IV to I as "Amen" and an ending on V as a comma. | the above | **`harmony.cadences.plagal-imperfect`**, `harmony.cadences.hear` | EAR `cadence-name` (new); MC `cadence-name`; MU | plagal cadence; imperfect cadence / half cadence (definitions pending Q17) |
| `g5-harmony-07-naming-cadences` *Which cadence?* | Name any cadence in C, G, D or F major from the score, including those with inversions before V. | the two above, `harmony.inversions.second` | **`harmony.cadences.name`** | MC `cadence-name` (new: grand stave, as sample Q5.2); LE (label the two chords, `cadence-chords`); EAR | none |
| `g5-harmony-08-choosing-chords-for-a-melody` *Chords for a melody* | Choose I, II, IV or V under the notes at a melody's cadence points. | the three above | **`harmony.cadences.choose-chords`** | LE `cadence-chords` (new, C5: five boxes under a melody, as sample Q5.1); MC (which chords contain this note, `chord-name` ext); EAR (authored) | none (marking pending Q18) |

#### Unit `terms-6`: Ornaments written out (1 lesson)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-terms-01-ornaments-written-out` *From notes to the sign* | See and hear each ornament written out in full and choose the sign that replaces it. | `terms.ornaments.recognise` | **`terms.ornaments.from-written-out`** | MC `ornament-sign` (new, C7: passage options); EAR (needs B4); SM (the written-out version that does not match the sign) | grace note; arpeggiation (spread chord) (both pending Q2, Q20) |

#### Unit `terms-7`: Italian and German terms (4 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-terms-02-dying-away` *Dying away* | Hear and name the words for fading to nothing. | `terms.dynamics.signs`, `terms.tempo.italian` | `terms.expression.italian`, `terms.dynamics.signs` | EAR (authored with today's diminuendo and slowing, Q24); MU; MC `term-meaning`; ORD (authored) | a niente, morendo, perdendosi, smorzando (smorz.), sotto voce |
| `g5-terms-03-singing-and-sorrow` *Singing, sorrow and spirit* | Hear and name six expressive words. | `terms.expression.italian` | `terms.expression.italian` | EAR; MU; MC `term-meaning` | cantando, sonoro, con dolore, doloroso, con spirito, largamente |
| `g5-terms-04-freely-and-onwards` *Freely, as if, straight on, reinforced* | Read *ad libitum*, *quasi*, *attacca* and hear *rinforzando*. | `terms.words.modifiers`, `terms.dynamics.signs` | `terms.words.modifiers`, `terms.dynamics.signs` | EAR (needs B2/B4: *rf* and *rfz*, Q25); MU; MC `term-meaning`; FIP (find the *rfz*, authored) | ad libitum (ad lib.), quasi, attacca, rinforzando (rf, rfz, rinf.) |
| `g5-terms-05-german-terms` *German words* | Read the six German words and match them to Italian and French ones. | `terms.expression.french` | **`terms.expression.german`** | MU (German to Italian); MC `term-meaning`; EAR | langsam, lebhaft, mässig, ruhig, schnell, traurig |

#### Unit `instruments-2`: Voices and the full orchestra (5 lessons, strand `terms`)

| Lesson | Goal | Needs | Skills | Questions | New terms (UK / US) |
| --- | --- | --- | --- | --- | --- |
| `g5-terms-06-voices` *Six voices* | Order the voice types by range and know which clef each sings from. | none | **`terms.instruments.voices`** | ORD (soprano to bass); MC `instrument-facts` (new: voices, as sample Q6.3); MU | soprano; mezzo-soprano; alto (voice); tenor (voice); baritone; bass (voice) |
| `g5-terms-07-more-of-the-orchestra` *Piccolo to harp* | Add the piccolo, cor anglais, harp and celesta, and tell single-reed from double-reed. | `terms.instruments.families` | `terms.instruments.families`, **`terms.instruments.sound`** | MC `instrument-facts` (new); MU (instrument to how it sounds) | piccolo; cor anglais / English horn; harp; celesta; single reed; double reed |
| `g5-terms-08-tuned-percussion` *Percussion that plays tunes* | Know the tuned percussion instruments and what "definite pitch" means. | the above | `terms.instruments.families`, `terms.instruments.sound` | MC `instrument-facts`; MU | definite pitch; xylophone; glockenspiel; marimba; vibraphone; tubular bells / chimes |
| `g5-terms-09-untuned-percussion` *Percussion without a pitch* | Know triangle, tambourine, castanets and tam-tam, and "indefinite pitch". | the above | `terms.instruments.families`, `terms.instruments.sound` | MC `instrument-facts` (as sample Q6.3: "cymbals have a definite pitch, true or false"); MU | indefinite pitch; triangle; tambourine; castanets; tam-tam |
| `g5-terms-10-clefs-ranges-and-transposing` *Who reads which clef* | Say which clef an instrument reads, which instruments transpose, and which could play a line at the same pitch. | the four above, `pitch.transpose.instrument`, `pitch.tenor.read` | **`terms.instruments.clefs-and-ranges`** | MC `instrument-facts` (new: clef, transposing, `ask: 'can-play'` from the range data, as sample Q7.3); MU | none |

#### Unit `reading-4`: Music in context (2 lessons)

| Lesson | Goal | Needs | Skills | Questions | New terms |
| --- | --- | --- | --- | --- | --- |
| `g5-score-reading-01-chords-and-cadences-in-a-piece` *Harmony in a real piece* | Find the chords, inversions and cadence in a short piano piece. | all of `harmony-7` and `harmony-8` | **`score-reading.passage.harmony`**, `score-reading.piano.read` | FIP (authored, grand stave); MC `chord-name` (ext, on the piece); MC (true or false, authored) | none |
| `g5-score-reading-02-music-in-context` *A Grade 5 piece* | Answer questions about one piece as the paper does: key, intervals in either hand, degrees, terms, instrument for a phrase, bar numbers. | all of Grade 5 | `score-reading.passage.find-features`, `score-reading.passage.key-and-shape`, `score-reading.passage.harmony` | FIP; MC (authored); EAR | none |

### 2.5 Order and dependencies for learners

- Inside each grade, rhythm, pitch, keys and terms units do not depend on each
  other, except: `pitch-5` (double sharps) comes before `scales-6` lesson 2
  (G♯ minor needs F𝄪) and before `harmony-5` lesson 2 (V in G♯ minor is D♯
  F𝄪 A♯). `scales-6` lesson 3 (technical names) comes before `harmony-5`.
- `harmony-4` (intervals) needs Grade 3 `harmony-3`. `pitch-7`
  (transposing instruments) needs `harmony-4` and `instruments-1`.
- `harmony-7` needs `harmony-5`; `harmony-8` needs `harmony-7`.
- `prerequisites` in lesson files list only lessons that exist when the
  lesson is written (guide section 8).

---

## 3. Gap analysis against the code

### 3.1 What the engine already does (checked by running it)

Every line below was printed by throwaway scripts importing `src/engine/pitch`
and `src/engine/rhythm` on 22 December 2026. Appendix C lists every check.

| Fact | Result | Where |
| --- | --- | --- |
| Key signatures to six | B major and G♯ minor 5; D♭ major and B♭ minor −5; F♯ major and D♯ minor 6; G♭ major and E♭ minor −6 (C♯ and C♭ major 7 and −7 too) | `pitch/key.ts` `keySignature`, `relativeKey` |
| Minor with double sharps | G♯ harmonic: G♯ A♯ B C♯ D♯ E F𝄪 G♯; G♯ melodic up: G♯ A♯ B C♯ D♯ E♯ F𝄪 G♯, down G♯ F♯ E D♯ C♯ B A♯ G♯; D♯ harmonic: D♯ E♯ F♯ G♯ A♯ B C𝄪 D♯; E♭ harmonic: E♭ F G♭ A♭ B♭ C♭ D E♭ | `key.ts` `scale` |
| Enharmonic keys | F♯ major F♯ G♯ A♯ B C♯ D♯ E♯ F♯; G♭ major G♭ A♭ B♭ C♭ D♭ E♭ F G♭ | `scale` |
| Chromatic scale | One fixed spelling: sharps up, flats down, tonic exactly as given at both ends. C up: C C♯ D D♯ E F F♯ G G♯ A A♯ B C. D down: D D♭ C B B♭ A A♭ G G♭ F E E♭ D. F♯ up: F♯ G G♯ A A♯ B C C♯ D D♯ E F F♯ | `key.ts` `chromaticScale` |
| Double accidentals | F𝄪4 is MIDI 67; F𝄪 = G, C𝄫 = B♭, E𝄫 = D enharmonically; B♯3 sounds the same as C4 | `pitch/core.ts` |
| Any interval, any two notes | F–B augmented 4th; B–F diminished 5th; F–G♯ augmented 2nd (3 semitones); G♯–F diminished 7th; E–F minor 2nd | `pitch/interval.ts` `intervalBetween`, `intervalName` |
| Compound intervals | C4–E5 major 10th; G3–D5 perfect 12th; E4–A♯5 augmented 11th; A3–E♭5 diminished 12th; C4–C6 perfect 15th | same |
| Writing above | augmented 12th above C4 is G♯5; perfect 12th above E♭4 is B♭5; diminished 7th above G4 is F♭5; augmented 2nd above D4 is E♯4 | `transpose` |
| Triads on I, II, IV, V, all positions | C major: I C E G, II D F A, IV F A C, V G B D; Ib E G C, Ic G C E. A minor: II B D F (diminished), V E G♯ B. G♯ minor V: D♯ F𝄪 A♯. B♭ minor V: F A C | `pitch/triad.ts` `triadOnDegree`, `triadPitches` |
| Transposition | concert F major for a B♭ clarinet is written in G major; concert D major for clarinet in A is F major; concert B♭ major for horn in F is F major; written D5 E5 F♯5 G5 A5 for B♭ clarinet sounds C5 D5 E5 F5 G5 | `transpose` |
| Alto and tenor | alto bottom line F3, middle C on the middle line (position 4); tenor bottom line D3, middle C on the 4th line (position 6); key signature layouts for both, checked against VexFlow by `stave/render/key-signature-positions.test.ts` | `core.ts` `stavePosition`; `key.ts` `keySignaturePositions` |
| New compound signatures | 6/4: "two dotted minim beats in a bar, with three crotchets in each beat"; 6/16: "two dotted quaver beats in a bar, with three semiquavers in each beat"; 4/8: "four quaver beats in a bar" | `rhythm/metre.ts`, `beat-info.ts` `describeBeat` |
| Double dots, duplets, quintuplets, sextuplets | double-dotted crotchet is 7/16 of a semibreve; two duplet quavers fill a 6/8 dotted beat and `tupletGroups` finds them (unit quaver, complete); five quintuplet semiquavers fill a crotchet; six sextuplet semiquavers (6:4) are one complete group | `duration.ts`, `api.ts` `tupletGroups` |

### 3.2 What the engine does not do (also checked by running it)

| Gap | Seen as | Affects |
| --- | --- | --- |
| **Irregular metres have no grouping** | 5/4, 7/4, 5/8, 7/8: `metreKind` "irregular", but `beatInfo` and `describeBeat` throw; five quavers in 5/8 get **no beams at all**; ten quavers in 5/4 are beamed in pairs; `groupingProblems` accepts any rest pattern (a minim rest on beat 1 of 5/4 passes); a whole silent bar of 7/8 fills with a semibreve rest (right, by ruling) | all of `rhythm-9` |
| **Roman numerals are not ABRSM style** | `romanNumeral` gives "ii", "iib", "ii°", "iv", "ic"; ABRSM writes I, II, IV, V in capitals for every quality, with b and c | `harmony-5` to `harmony-8`, the mock |
| **Minor-key numerals outside harmonic minor throw** | G major in A minor: "Root G is not a degree of the key" (handover backlog 11) | only if Q15 wants melodic-minor chords (recommendation: no) |
| **Chords with doublings cannot be identified** | `identifyTriad` returns null for four notes (C3 G3 C4 E4) | `harmony.chords.spread`, every grand-stave chord |
| **No cadence functions** | nothing names a cadence or lists the chords that contain a melody note | `harmony-8` |
| **No chromatic scale checker** | `scale(..., 'chromatic')` produces one spelling; nothing marks a learner's other correct spelling as right | `scales-7` |
| **Doubly augmented or diminished intervals throw** | F𝄪4–C5 and C♭4–G♯4 throw "doubly augmented or diminished" | fine: not in the syllabus; generators must never draw such pairs |
| **Transposed keys beyond seven throw** | concert F♯ major for a B♭ instrument would be G♯ major (eight sharps); concert A♭ major for clarinet in A is C♭ major (seven flats) | `instrument-transpose` must filter keys (Q21) |
| **No ornaments, grace notes, arpeggiation, transposing parts, two-stave scores, rf/rfz** | nothing in `types.ts` | sections 3.3 and 3.4 |

### 3.3 Topic by topic

Columns as in the Grade 2-3 plan: **Engine**, **Draw** and **Edit** (the
stave), **Type** (a question type exists), **Gen** (a generator exists),
**Audio**. A gap names the files likely affected.

| Topic | Engine | Draw | Edit | Type | Gen | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 4/8, 6/4, 9/4, 6/16, 9/16, 12/16 | Yes (3.1) | Numbers yes | Yes | Yes | **Partly**: `count-beats`, `fix-beaming` (`ALLOWED_TIMES`), `complete-the-bar`, `spot-the-bar`, `place-bar-lines`, `tap-note-values` take the Grade 1-3 signature lists (`shared/bars-schema.ts` `gradeTimeSchema`) | Yes (felt beat) |
| Double dots | Yes (lengths, names "double-dotted minim rest") | Yes (VexFlow dots) | `palette.dots` already allows 2 | Yes | **Pools refuse**: `shared/params.ts` `checkPool` and `shared/bars.ts` `isQuarterBeat` reject a double-dotted crotchet (7/16 is not a whole number of quarter beats) | Yes |
| Duplets | Yes (`tupletGroups`, beams) | Brackets yes (`notation/tuplets.ts` uses `tupletGroups`); **"2" bracket needs a look** | No (tuplets not editable, by design) | **TAP refuses tuplets other than triplets** (`questions/tap-rhythm/schema.ts`); `countText` in `notation/reason-helpers.ts` writes thirds and quarters only | none | Yes |
| Rewrite simple ↔ compound | Yes (lengths) | Yes | n/a | MC with passage options | **None**: new `rewrite-metre` | Yes |
| Irregular time | **No grouping** (3.2) | Numbers yes; beams wrong | Yes | Every type takes any time, but `reason-helpers` `beats()` and `tap-rhythm/reason.ts` need a beat (`beatInfo` throws) | **None accept irregular**: `gradeTimeSchema` | Click: `audio/timing.ts` clicks `feltBeat`, the written unit, so 5/8 clicks five even quavers with no group accent |
| Quintuplets, sextuplets | Yes | Brackets drawn by length; check "5" and "6" placement and the semiquaver sextuplet beam | No | MC; TAP refuses; `countText` cannot say "⅕" | none | Yes |
| Alto and tenor clefs | Yes | **Drawn in jsdom tests only; never looked at in a browser** (`stave/notation/notation.test.ts`, `render/draw.test.ts`) | Editable range −6..14 in every clef (`stave-interaction.md` 2.5) | NOS `clefSchema` already lists all four | **Treble and bass only**: `shared/params.ts` `clefChoiceSchema`, and `z.enum(['treble', 'bass'])` in `play-written-note`, `interval-*`, `key-facts`, `spot-scale-note`, `scale-complete`, `triad-complete`, `needs-accidental`, `accidental-lasts`; `same-note-other-clef` and `octave-transpose` `from` | Yes |
| Double sharps and flats | Yes | Yes | **The stave edits them** (`palette.accidentals: 'double'`, `stave/edit/constraints.ts` `SIGN_SETS`) **but no question asks for them**: NOS `signSchema` is −1..1 (`questions/note-on-stave/schema.ts`); `place-notes` passes `{ accidentals: true }`, single signs only (`place-notes/component.tsx`) | as Edit | **Keys capped at four**: `shared/params.ts` `MAX_KEY_SIGNATURE = 4` ("every scale note stays within one sharp or flat") | Yes (MIDI) |
| Enharmonics | Yes | Yes | n/a | MC | **None**: new `enharmonic` | Yes |
| Keys to five and six | Yes | Yes | Yes | Yes (KB marks by MIDI) | **Capped at four** (above); scale octaves in `scale-complete` and `spot-scale-note` assume treble or bass | Yes |
| Technical names | Yes (`degreeName`) | n/a | n/a | MC, FIP | **`key-facts` asks numbers only** | n/a |
| Chromatic scale | Spelling: one way only; **no checker** (3.2) | Yes | Yes | KB holds 8 targets, so 13 notes is two questions; PN `MAX_BLANKS` 12 (11 blanks fit) | **None** | Yes |
| Intervals between any two notes | Yes | Yes | Yes | Yes | **From the tonic only**: `interval-by-number`, `interval-quality`, `interval-write`, `interval-place` all build on a key's tonic; qualities perfect, major, minor | Yes |
| Augmented and diminished | Yes | Yes | Yes | Yes | **No** (above) | Yes |
| Compound intervals | Yes ("major 10th"); **no "compound major 3rd" form** | Yes | Yes (two ledger lines' range may limit: C4 to C6 is positions −2 to 12 in treble) | Yes | **No** | Yes |
| Primary triads, II, inversions | Yes (3.1) | Yes | Chord editing exists | PN `triad-complete`; MC | **`triad-complete` and `key-facts` are tonic-triad only** | Yes |
| Chords spread over two staves | **`identifyTriad` refuses doublings** | **No two-stave drawing**: a `Passage` is one stave (`types.ts`: "Multi-stave (SATB) arrives in Phase 4") | No (not needed in Phase 3) | **No type shows a grand stave** | none | **Plays one stave** (`audio/performance.ts`) |
| Roman numerals | **Not ABRSM style** (3.2) | n/a | n/a | MC, LE | none | n/a |
| Cadences | **None** | as above | n/a | MC, EAR, LE | **None** | Yes once two staves play |
| Choosing chords for a melody | **None** (needs "chords containing this note" and cadence rules) | text boxes under notes: **no type** | n/a | **No type labels notes**: new LE | **None** | n/a |
| Transposing instruments | Yes (`transpose`), but **no `Passage` field says "this is a B♭ part"** | instrument name at the start of the stave: **no** | n/a | SM, MC, PN (with a source passage, `place-notes` `source`) | **None** | **Plays written pitch** (would sound a tone too high) |
| Ornaments | **Not in `types.ts`** | **No** (VexFlow has `Ornament`: `tr`, `turn`, `mordent`, `mordent_inverted`; `GraceNote`) | n/a | MC, MU | **None** | **No**; and a realisation is needed to draw "written out" versions (Q20) |
| Grace notes, arpeggiation | **No** | **No** (VexFlow `GraceNote`, `Stroke`) | n/a | MC | none | No |
| Rinforzando | **`DynamicAccent` is fp, sf, sfz only** | no glyph | n/a | MU, MC | authored | no |
| *stringendo*, *smorzando*, *morendo*, *a niente* | *stringendo* can be authored as `accel` with words; the rest as words plus a `dim` hairpin and `rall` (Q24) | words yes | n/a | EAR | authored | Yes with the existing kinds |
| Instruments and voices | **No data**: families, clefs, transposition, sound production and ranges must live somewhere checkable | pictures: **none** (Q22) | n/a | MC, MU, ORD | **None**: new `instrument-facts` reading `content/instruments.json` (A6) | **Piano voice only** (Q23) |
| Terms (Italian, French, German) | words | words (`Expression.words` already has `lang: 'fr' \| 'de'`) | n/a | MU, MC | `term-meaning` works from the glossary, **after one import line per new glossary file** (`generators/term-meaning/terms.ts` `GLOSSARY_FILES`) | n/a |

### 3.4 Gaps outside the stave and generators

1. **Generator determinism.** As at Phase 2: every extension keeps existing
   params drawing exactly what they draw now; new behaviour comes from new
   params or new `ask` values. This matters more now: four grades of lessons
   and three mock papers depend on today's draws. The key cap is the clearest
   case: `MAX_KEY_SIGNATURE` stays 4 for existing params, and a new
   `maxSignature` param (allowed 5 or 6) opens the new keys.
2. **Two-stave scores are a contract change.** `Passage` is one stave. A new
   `Score` type (several staves sharing key and time, joined by a brace) must be
   added without changing `Passage`, and accepted wherever an exhibit or a
   read-only question face takes a passage. It should be designed now so that
   Phase 4's SATB editor extends it rather than replaces it (task A1, Opus).
3. **A new question type needs a migration.** `label-events` needs migration
   `0009_label_events.sql` adding it to the `question_type` enum, and an
   entry in `PENDING_DB_QUESTION_TYPES` in `src/sync/wire.ts` until the owner
   applies it (as `place-notes` waits for 0006 today).
4. **Glossary files.** `content/glossary/4.json` and `5.json`; an import line
   for each in `generators/term-meaning/terms.ts`; the Term Blitz decks build
   themselves. Check `generators/shared/test-kit.ts` reads every file.
5. **Skill list, coverage, titles.** New skill ids go into section 9 of the
   authoring guide, then `node scripts/generate-skills.mjs`; rows in
   `generators/coverage.ts`; unit titles in `src/progress-view/titles.ts`;
   section 10 lesson lists for Grades 4 and 5 before lesson authors start.
6. **Mastery and placement.** The mastery model, Daily Mix and mistake bank
   need nothing new: they work from skills and reviewed lessons. Placement
   (`src/mastery/placement.ts`) has start hints `new`, `some`, `grade1`; a
   learner who has passed Grade 3 starts the search far too low. Add a hint
   ("I've done Grade 3 or more", starting at the last Grade 3 lesson of each
   track) and check the 45-question hard stop still places a Grade 5 learner
   (simulation in `src/mastery/sim`). Grade badges (`grade:4`, `grade:5`)
   already follow from `completeGrades`.
7. **Mock papers.** The Grade 4 and 5 papers have the 10, 10, 15, 10, 10, 10,
   10 layout and two hours. `src/mock/schema.ts` can express seven sections;
   music in context needs a grand-stave exhibit (B3).
8. **Performance budget.** Lessons and mocks are at the 250 KB line. The new
   generators load on demand and cost nothing until used, but: the glossary is
   imported whole by `term-meaning` (about 75 new entries); ornaments and the
   grand stave add drawing code inside `components/stave` (VexFlow itself is
   already the 381 KB on-demand chunk, so its `Ornament`, `GraceNote` and
   `StaveConnector` classes are already downloaded); `content/instruments.json`
   must load on demand, never on the dashboard or course map. Every B and C
   task runs `npm run build && npm run check:budget`.
9. **Content baselines.** `src/audio/lesson-schedule.baseline.test.ts`,
   `src/engine/expression/lesson-schedule.baseline.json` and
   `src/components/stave/render/layout-baseline.test.ts` fingerprint every
   existing content passage. New content files are accepted; existing ones
   must stay identical. A task that changes one has changed how existing
   lessons look or sound and must say so; nobody refreshes a baseline to make
   a red test pass.

---

## 4. Build tasks

Each task is sized for one sub-agent in its own worktree (`handover.md`
section 6). "Owns" lists what it may edit; tasks in one wave can run in
parallel because their owned files do not overlap. Shared registry files
(`src/lesson/generators/index.ts` and `load.ts`, `src/lesson/questions/index.ts`
and `load.ts`, `src/components/site/games.ts`) take one line each; the
orchestrator merges those lines.

### 4.1 What every brief must say (lessons learned in Phase 2)

Paste this list into every Phase 3 brief. Each item cost real time in Phase 2.

1. **Commit each finished piece as you go**, with the session lines. The usage
   window ends without warning; uncommitted work is lost or must be redone.
2. **A new generator or question type is registered twice**: in `index.ts` and
   in its folder's `load.ts`. `load.test.ts` fails if they differ. Never
   import a generator's or type's `index.ts`, or either full registry, from
   page code.
3. **Run the budget**: `rm -rf .next && npm run build && npm run check:budget`.
   No zod schema built at module level in a file the dashboard, course map or
   games import. If a page grows on purpose, raise its line in
   `scripts/check-bundle-budget.mjs` in the same commit and say why.
4. **Baselines stay identical for existing content** (3.4 item 9). New
   content files are accepted automatically. If an existing fingerprint
   changes, stop and report: it means existing lessons look or sound different.
5. **Look at it in a real browser**: 390 x 844 screenshots, both themes, of
   every new glyph or layout (alto and tenor clefs with key signatures to six,
   𝄪 and 𝄫 beside notes and in chords, each ornament, grace notes, duplet,
   quintuplet and sextuplet brackets, irregular beaming, the grand stave with a
   brace and chords, an instrument label). Read the screenshots: check nothing
   is clipped (Phase 2 clipped slurs, tuplet numbers and words at the stave
   edge) and nothing overlaps on a narrow phone. CI fonts are wider than the
   workspace's.
6. **Music is sampled by hand.** Builders of generators print 20 seeds of each
   new ask and include the printout in the report; the orchestrator checks a
   sample against the engine and the owner's rulings; Opus checks every
   harmony and cadence generator.
7. **Old params draw exactly as before.** Every generator extension has a
   test that today's params give byte-identical questions for 50 seeds.
8. **Owner rulings live in named constants** (as `MAX_KEY_SIGNATURE`), so a
   changed ruling is a one-line change. Where a ruling is missing, build the
   recommended default, isolate it, and list it under "judgement calls".
9. **Do not rename exported symbols** other worktrees use.
10. **Report** what was verified, what was not, and every judgement call; for
    lesson authors also "what stopped you teaching this the way it should be
    taught" (that list became Phase 2's platform backlog).

### Wave 0: the owner (blocks some tasks, not all)

Answers to section 5. Each task says which questions it needs. Waves 1 and 3
can start on everything not marked.

### Wave 1: design and data (parallel)

| Id | Task | Model | Owns | Needs |
| --- | --- | --- | --- | --- |
| A1 | **Contracts for Grades 4 and 5.** Backward-compatible changes to `src/engine/types.ts` and `src/engine/api.ts`: `TimeSignature.groups?: number[]` (how an irregular bar is grouped, in bottom-number units; drawing unchanged); `BeatInfo` for irregular metres (unequal beats) or a separate `groupInfo(time)`; `NoteEvent.ornament?` (trill, turn, upper mordent, lower mordent, with an optional accidental on the auxiliary note) and `NoteEvent.grace?` (acciaccatura or appoggiatura, pitches, value); arpeggiation (pending Q2); `DynamicAccent` gains `rf`, `rfz`; `Passage.transposition?` (instrument name and the interval from written to sounding pitch); a **`Score` type** for read-only multi-stave music (staves sharing key and time, a brace, instrument names), designed so Phase 4's SATB editor can extend it; pitch-engine additions `identifyChord(pitches)` (any number of notes, doublings allowed), `romanNumeral` style option (`'abrsm'`: capitals, b and c), `chordsContaining(key, pc, degrees)`, `cadenceType(key, from, to)`, `chromaticSpellingProblems(notes)`, `intervalName` compound form, `transposeKey(key, interval, direction)` (throws past seven); rhythm additions for irregular groupings (`irregularGroupings(time)`, beaming and rest rules by group); ornament realisation (`realiseOrnaments(passage)`, for playback and for drawing written-out versions). Write **`docs/grades-4-5-platform.md`** with the contract, the build notes for B1 to B9, and the questions left open | Opus | the two contract files, the new doc | Q8, Q14, Q16, Q17, Q20 |
| A2 | **`label-events` question type design.** One type for: Roman numerals in boxes under melody notes or chords (sample Q5.1, 5.3), names of marked intervals, technical names of marked notes, cadence names. Payload (passage or score, marked events, the label set, accepted labels per box, several right answers per box), marking (per box, partial credit like `find-in-passage`), reasons, phone layout (labels under a 390 px stave), keyboard and screen-reader operation, the migration. Adds section 2.15 to `docs/question-payloads.md` | Opus | `docs/question-payloads.md` (new section only) | Q14, Q18 |
| A3 | **Generator specifications for Grades 4 and 5.** For every (ext) and (new) generator in section 2: params, `rng` call order, distractors in priority order, prompts, reasons, skills, and the guarantee that old params draw as before. Write `docs/generators-grades-4-5.md` in the style of `generators-grades-2-3.md`, with its quick-reference table and an engine-checked section | Opus | the new doc | A1, A2, Q5 to Q21 as each generator needs |
| A4 | **Authoring guide for Grades 4 and 5.** Appendix A skill ids into section 9, section 2's lesson lists into section 10, US terms for Grades 4 and 5 into section 7, notes on the grand stave and on clefs (no invented memory aids for alto and tenor: owner ruling), then `node scripts/generate-skills.mjs`; unit titles in `src/progress-view/titles.ts` | Haiku | `docs/lesson-authoring-guide.md`, `src/lesson/skills.ts`, `src/progress-view/titles.ts` | this plan |
| A5 | **Glossary.** `content/glossary/4.json` and `5.json` from Appendix B (lesson voice, 60 words at most, `us` where given, `language` `it`, `fr` or `de`); the two import lines in `generators/term-meaning/terms.ts`; check `generators/shared/test-kit.ts` reads every file | Haiku | the two glossary files, `term-meaning/terms.ts` (import lines only), `test-kit.ts` | Q2, Q13, Q27 for some entries |
| A6 | **Instrument and voice data.** `content/instruments.json` and its zod schema: for each instrument and voice in section 1, the family, clef or clefs, transposition (none, or the interval), how the sound is made (bowed or plucked string, single reed, double reed, no reed, lip-buzzed, struck), definite or indefinite pitch, and a written range as two `Pitch` objects; source for each range in a comment field; a test that every range is ordered and every transposition is one the engine can apply. **The owner checks every row before any lesson uses it** (Q22) | Sonnet | `content/instruments.json`, `src/lesson/instruments/**` | none |

### Wave 2: platform (B1, B2, B7 in parallel; then B3, B4, B5 in parallel; then B6, B8)

| Id | Task | Model | Owns | Needs |
| --- | --- | --- | --- | --- |
| B1 | **Rhythm engine.** Irregular groupings: `irregularGroupings`, `beamGroups` by group (5/8 as 3 + 2 beams [0,1,2] [3,4]), `groupingProblems` rules by group (one rest per group, no rest across groups), `restsToFill` by group, `describeBeat` for irregular metres; the rest rules of Q6 for 6/4, 9/4 and the 16 signatures; duplet and quintuplet lengths in `countLength`; table tests for every Grade 4 and 5 signature | Sonnet | `src/engine/rhythm/**` | A1, Q6, Q8 |
| B2 | **Pitch engine.** `identifyChord`, `romanNumeral` ABRSM style (existing default unchanged), `chordsContaining`, `cadenceType`, `chromaticSpellingProblems` (the Q9 rules), compound interval names, `transposeKey`; table tests for every Grade 4 and 5 key, every chord on I, II, IV, V in every position, and every cadence pair in C, G, D and F major | Sonnet, reviewed by Opus | `src/engine/pitch/**` | A1, Q9, Q13 to Q17 |
| B7 | **Expression engine.** `realiseOrnaments` (the Q20 conventions), `rf`/`rfz` loudness, the transposition field in `validateExpression` and a sounding-pitch helper (as `octaveShifts` does for 8va), the Zod passage and score schemas in `face-schema.ts` and exhibit validation in `src/lesson/schema.ts`. Snapshot: passages without the new fields validate and realise exactly as before | Sonnet | `src/engine/expression/**`, `src/lesson/questions/face-view/face-schema.ts`, exhibit validation in `src/lesson/schema.ts` | A1, Q20, Q25 |
| B3 | **Stave.** Look at alto and tenor in a real browser and fix what is wrong; key signatures to six sharps and flats in all four clefs; 𝄪 and 𝄫 spacing in chords; ornament glyphs (owner checks which mordent sign is which, Q20) and accidentals on them; grace notes; arpeggiation (if Q2); duplet, quintuplet, sextuplet brackets; irregular beaming from B1; **the grand stave**: two staves, brace, aligned bar lines, chords split between hands, read-only, width and line breaks at 390 px; an instrument label ("Clarinet in B♭") at the start; screen-reader descriptions for all of it; the dev harness page `/dev/stave-grades-4-5` | Sonnet | `src/components/stave/**` | A1, B1 |
| B4 | **Audio.** Play ornaments and grace notes from `realiseOrnaments`; *rf*/*rfz*; transposing parts at concert pitch; a grand stave as one performance (both staves together, one tempo map); an irregular-metre click that accents the first beat of each group. Snapshot: passages without the new fields schedule exactly as before (the baseline test) | Sonnet | `src/audio/**` | B7 |
| B5 | **Question platform.** NOS accidentals ±2 (new payload flag, old payloads unchanged); `place-notes` double accidentals (`accidentals: 'double'`); every read-only face (MC options, FIP, SM, EAR, exhibits) accepts a `Score`; TAP accepts duplets and irregular metres per Q5 (quintuplets and sextuplets never); `beats()` and `countText` wording for irregular metres, duplets and fifths of a beat; reasons that name alto and tenor clef positions | Sonnet | `src/lesson/questions/**` except `label-events` | B1, B3, Q5 |
| B6 | **`place-notes` for Grades 4 and 5.** Blanks in alto and tenor; double sharps and flats in the palette; a source passage in another clef or at another pitch for `instrument-transpose` and `octave-transpose` write modes; the key signature shown or given for transposition. Payload compatibility tests for every existing `place-notes` question | Sonnet | `src/lesson/questions/place-notes/**` | B5 |
| B8 | **`label-events` build.** The type from A2: schema, marking, component, tests, e2e with axe; migration `0009_label_events.sql`; `'label-events'` in `PENDING_DB_QUESTION_TYPES` until the owner applies 0009 | Sonnet | `src/lesson/questions/label-events/**`, `supabase/migrations/0009_*.sql`, the pending list in `src/sync/wire.ts` | A2, B3 |
| B9 | **Placement for Grade 3 and above.** The new start hint, the simulation rerun with Grades 4 and 5 tracks, the 45-question stop checked; the welcome screen's third choice | Sonnet | `src/mastery/placement.ts`, `src/mastery/sim/**`, the placement screens | lessons of at least one Grade 4 unit merged |

### Wave 3: generators (C3 and C7 can start in wave 1; the rest after their platform)

| Id | Task | Model | Owns | Needs |
| --- | --- | --- | --- | --- |
| C3 | **Keys generators.** `maxSignature` param (5, 6) in `shared/params.ts` with `MAX_KEY_SIGNATURE` unchanged for old params; alto and tenor in `clefChoiceSchema` (a new schema, old one unchanged) and scale octaves for them; extend `key-facts` (`technical-name`, `note-for-name`, `enharmonic-key`, keys to six), `spot-scale-note`, `play-scale-or-triad` (chromatic, keys to six), `scale-complete`, `write-key-signature` (alto, tenor), `needs-accidental`; new `chromatic-scale` (MC true or false, SM, PN) once B2's checker exists | Sonnet | those generator folders, `shared/params.ts`, `shared/pitch-utils.ts` | A3 (B2 for `chromatic-scale`) |
| C7 | **Terms, ornaments and instruments generators.** New `ornament-name` (MC), `ornament-sign` (MC, written-out passage options, after B7), `instrument-facts` (MC and true or false from A6's data; `ask`: family, clef, reed, definite pitch, transposing, higher or lower, `can-play`) | Sonnet | those folders | A3, A6 (B3, B7 for ornament faces) |
| C1a | **Rhythm generators: bars.** `shared/bars.ts` and `bars-schema.ts` for the Grade 4 and 5 signatures, double dots, duplets and irregular groups; extend `tap-note-values` (duplets, irregular per Q5), `tap-rests-and-ties`, `complete-the-bar`, `spot-the-bar`, `place-bar-lines` | Sonnet | those folders, `shared/bars.ts`, `shared/bars-schema.ts` | A3, B1, B5 |
| C1b | **Rhythm generators: values and grouping.** Extend `count-beats` (`fits`, `meaning`, `metre` for every signature; tuplet lengths; double-dotted exchanges), `fix-beaming` (new signatures, irregular), `choose-note-value`, `match-note-values`, `order-note-values` (double dots); new `rewrite-metre` | Sonnet | those folders (reads, never edits, `shared/bars.ts`) | A3, B1, B5 |
| C2 | **Pitch generators.** Extend `name-note-on-stave` and `play-written-note` (alto, tenor, double accidentals), `same-note-other-clef` and `choose-clef` (four clefs; `ask: 'scale'`), `octave-transpose` (any pair of clefs), `accidental-lasts` (cancelling double accidentals, Q10); new `enharmonic` | Sonnet | those folders | A3, B5, B6 |
| C4 | **Interval generators.** New `interval-name` (any two notes, within a key or from any note, five qualities, compound; MC and LE modes); extend `interval-quality`, `interval-write`, `interval-place` (any lower note, augmented and diminished, compound), `major-or-minor-by-ear` (minor 2nd) | Sonnet | those folders | A3, B2, B6, B8 |
| C5 | **Chord and cadence generators.** New `chord-name` (MC and LE; single stave or grand stave; degrees, positions, keyboard layout per Q16; ABRSM numerals); extend `triad-complete` (any degree of I, II, IV, V; inversions) and `play-scale-or-triad` (triads on any degree); new `cadence-name` (MC and EAR; C, G, D, F major), new `cadence-chords` (LE; melodies with marked cadence points; acceptable chords per Q18) | Sonnet, reviewed by Opus | those folders | A3, B2, B3, B8 |
| C6 | **Transposition generator.** New `instrument-transpose`: MC (one note), SM (tick or cross each note and the key signature of a transposition with planted errors, as sample Q2.3), PN write mode; instruments B♭ clarinet and trumpet, A clarinet, F horn and cor anglais (Q19); both directions; keys filtered so both stay within six sharps or flats (Q21); the interval always named in the prompt | Sonnet | that folder | A3, B2, B6, B7 |
| C8 | **Coverage and doc examples.** Rows in `coverage.ts` for every new skill; quick-reference rows parsed by `doc-examples.test.ts` | Haiku | `coverage.ts`, `doc-examples.test.ts`, the quick-reference table | C1a to C7 |

### Wave 4: lessons (one Sonnet agent per unit, in batches of two or three)

Each agent gets `docs/briefs/lesson-author.md` (its "Grade 1" wording widened
to the grade), section 4.1 above, and a message naming its unit and lessons
from section 2. Every lesson is a draft.

| Id | Unit | Can start after |
| --- | --- | --- |
| D1 | G4 `terms-5` (4: words only) | A4, A5 |
| D2 | G4 `instruments-1` (5) | A4, A5, A6 checked by the owner, C7 |
| D3 | G4 `scales-6` (3) | A4, A5, C3, D7 merged (lesson 2 needs double sharps) |
| D4 | G4 `scales-7` (2) | C3 (`chromatic-scale`), B2 |
| D5 | G4 `rhythm-7` (4) | C1a, C1b, Q6 |
| D6 | G4 `rhythm-8` (3) | C1a, C1b, B5, Q5, Q7 |
| D7 | G4 `pitch-4` and `pitch-5` (5) | C2, B3 (alto looked at), B6 |
| D8 | G4 `harmony-4` (4) | C4 |
| D9 | G4 `harmony-5` (3) | C5, B3 (grand stave) |
| D10 | G4 `terms-4` (2) | B3, B4, B7, C7, Q20 |
| D11 | G5 `rhythm-9` and `rhythm-10` (5) | C1a, C1b, B4 (group click), Q5, Q8 |
| D12 | G5 `pitch-6` and `pitch-7` (5) | C2, C6, B4 (concert-pitch playback) |
| D13 | G5 `scales-8` (3) | C3 |
| D14 | G5 `harmony-6` (2) | C4 |
| D15 | G5 `harmony-7` (4) | C5, B8 |
| D16 | G5 `harmony-8` (4) | C5, B8, Q17, Q18 |
| D17 | G5 `terms-6` and `terms-7` (5) | A5, C7, B4, Q24, Q25 |
| D18 | G5 `instruments-2` (5) | A6 checked, C7 |
| D19 | G4 `reading-3` and G5 `reading-4` (4) | the rest of the grade merged; B3 grand stave |

### Wave 5: mock papers and placement (parallel)

| Id | Task | Model | Owns | Needs |
| --- | --- | --- | --- | --- |
| E1 | **Grade 4 mock paper**: `content/mocks/grade-4.json`, seven sections at 10, 10, 15, 10, 10, 10, 10, music in context around one original two-stave piece, about an hour (the real exam allows two) | Sonnet | that file | C1a to C7 |
| E2 | **Grade 5 mock paper**: the same for Grade 5, including a five-box chord question and a transposition to check | Sonnet | `content/mocks/grade-5.json` | C1a to C7, B8 |
| E3 | B9 placement (above), once Grade 4 lessons are reviewed | Sonnet | as B9 | the owner's review of some Grade 4 lessons |

### Wave 6: games (parallel; games never count towards skills, ruling 26)

| Id | Game | Built on | Model | Needs |
| --- | --- | --- | --- | --- |
| F1 | **Interval Ears**: hear two notes, name the interval against the clock; decks by grade (numbers at Grade 1, perfect, major and minor at Grade 3, augmented and diminished at Grade 4, compound at Grade 5) and melodic or harmonic; a "sing it back" mode is out of scope (no microphone) | `interval-name` draws, the audio engine | Sonnet | C4 |
| F2 | **Chord Stack**: build the named chord (V of D major, IIb of F major) by tapping keys or stave positions as fast as possible; streak bonus for root, 3rd, 5th in the right order | `chord-name`, the keyboard, `identifyChord` | Sonnet | C5 |
| F3 | **Cadence Call**: hear the last two chords of a phrase and call perfect, plagal or imperfect; later rounds show the score as well or instead | `cadence-name`, grand-stave playback | Sonnet | C5, B4 |
| F4 | **Transposer**: a short line appears for a named instrument; drag it to concert pitch (or the reverse) note by note against the clock; the key signature is the first move | `instrument-transpose`, `place-notes` write mode | Sonnet | C6, B6 |

### Wave 7: review

| Id | Task | Model |
| --- | --- | --- |
| R1 | Musical correctness: run every new generator with 20 seeds and check every key, spelling, interval, chord, numeral, cadence and transposition by hand against the engine and the rulings; read every notated example in every lesson for the new keys, clefs, ornaments and chords | Opus (orchestrator) |
| R2 | `npm run e2e:sweep` over the new lessons; 390 px screenshots of every item in 4.1 point 5 and every `label-events` and grand-stave question | Sonnet |
| R3 | Budget and baselines on `main` after the last merge: every route under its line, every baseline unchanged | Haiku |

### Critical path

A1, then B1 and B2, then B3 (grand stave), then B8, then C5, then D15 and D16
(Grade 5 chords and cadences), then D19 and E2. The terms, instruments and
keys lessons (D1, D2, D13) and C3 and C7 do not wait for any of it, so they can
be written while the platform work runs.

---

## 5. Questions for the owner

Each has a recommendation, so "yes to all" is a valid answer.

**Scope and syllabus**

1. **72 lessons, or nearer 66?** The six-new-terms rule makes the
   instrument units ten lessons. *Recommendation:* keep 72. If you would
   rather have fewer, the instruments could be taught from an "instrument
   card" page (built from the A6 data) with glossary entries only for the
   families and ideas (reed, definite pitch), not for every instrument; the
   instrument units then shrink from five lessons to three in each grade, and
   merging the two duplet lessons of `rhythm-8` gives 67. I do not recommend
   breaking the six-term rule for Italian words.
2. **Grade placements I could not read** (section 1.1). Please check the
   specification's tables for: French terms at Grade 4 and German at Grade 5;
   instrumental directions (*pizz., arco, con/senza sordini*, bowing signs
   looked like Grade 3; *una corda, tre corde*, pedal marks, *m.s., m.d.*
   like Grade 4); grace notes and arpeggiation at Grade 5; which instruments
   are Grade 4 and which Grade 5. *Recommendation:* as placed in section 2.
   If the string directions are Grade 3, our Grade 3 is missing them; teach
   them in `g4-terms-11` now and add one short Grade 3 lesson later.
3. **12/4 and 2/8** are not in the Grade 4 list. *Recommendation:* do not
   teach them; never use them, even as wrong answers.
4. **4/8 at Grade 4.** Your ruling 14 kept 4/8 as a wrong answer at Grade 2.
   *Recommendation:* teach it at Grade 4 (`g4-rhythm-03`); it stays a wrong
   answer in Grades 2 and 3 questions.
5. **Tapping at Grades 4 and 5.** *Recommendation:* learners tap quaver
   duplets in 6/8 (50 to 66 dotted-crotchet beats a minute), 6/4 at 40 to 50
   dotted minims, and 5/4 and 7/8 with the click accenting each group (5/4 at
   80 to 100 crotchets; 7/8 at 160 to 200 quavers). Never double-dotted notes,
   quintuplets, sextuplets or the 16 signatures.
6. **Rests in the new compound signatures.** *Recommendation:* the 6/8, 9/8
   and 12/8 rules (your rulings 4 and 6) carry over exactly with values
   doubled (6/4, 9/4) or halved (6/16, 9/16, 12/16): one rest per dotted beat,
   a rest may cover the first two divisions of a beat but not the last two,
   a silent half of 12/16 is one dotted crotchet rest.
7. **Rewriting simple and compound (triplets and duplets).** *Recommendation:*
   only these pairs: 2/4 with triplets and 6/8; 3/4 with triplets and 9/8; 4/4
   with triplets and 12/8; and the reverse with duplets. Taught at Grade 4,
   asked again at Grade 5 (the sample paper does).
8. **Irregular groupings.** *Recommendation:* 5/8 and 5/4 as 3 + 2 or 2 + 3;
   7/8 as 2 + 2 + 3, 2 + 3 + 2 or 3 + 2 + 2; 7/4 as 4 + 3 or 3 + 4. A bar is
   correct when its beams and rests show one of these groupings throughout.
   Every example and question states its grouping in the data, and the
   beaming shows it. "Quintuple" and "septuple" are mentioned in words, not
   taught or asked.
9. **Chromatic scale spelling.** *Recommendation:* teach one safe method
   (sharps going up, flats coming down, as the engine writes it), and accept
   any spelling that keeps these rules: first and last note spelled the same;
   every step a semitone; no letter name used more than twice, not counting
   the final note; accidentals cancelled correctly. The terms "harmonic" and
   "melodic" chromatic are not used.
10. **Cancelling a double sharp.** After F𝄪 in a bar, a following F♯ needs a
    ♯ sign (modern practice), not ♮♯. *Recommendation:* teach the single ♯ and
    accept ♮♯ as also right.
11. **Technical names in minor keys.** *Recommendation:* "leading note" always
    means the raised 7th (as in your ruling 10); the lowered 7th is described
    in words and "subtonic" is not taught. US learners see "leading tone".
12. **The augmented 2nd.** Your ruling 9 calls the harmonic minor gap "three
    semitones" at Grades 2 and 3. *Recommendation:* at Grade 4 it is named an
    augmented 2nd ("the three-semitone gap you know has a name"); earlier
    lessons are unchanged.
13. **Compound interval names.** ABRSM accepts "major 10th" and "compound
    major 3rd". *Recommendation:* teach both; questions accept both; answer
    options use the number form (major 10th), as the sample paper does, with
    "compound major 3rd" in the reason. Up to two octaves (a 15th).
14. **Roman numerals.** *Recommendation:* ABRSM style everywhere: capitals for
    every chord (I, II, IV, V), b and c for inversions, root position plain
    (accept "Ia" when typed or chosen). No lower case, no ° sign, until Phase 4.
15. **II in a minor key** is diminished (in A minor B D F). *Recommendation:*
    taught and recognised in all positions, but generated examples and
    cadence melodies use it only as IIb, the usual position. Melodic-minor
    chords (G major in A minor) are not taught at Grade 5.
16. **How a "chord" is laid out.** *Recommendation:* generated chords on a
    grand stave are keyboard style: the bass note in the left hand, three
    notes in the right hand within an octave; the root doubled in root
    position and first inversion (never the leading note), the bass (5th)
    doubled in second inversion. Four-part choir layout appears only in
    authored read-only examples.
17. **What counts as each cadence.** *Recommendation:* perfect V to I, both
    in root position; plagal IV to I, both in root position; imperfect any of
    I, Ib, Ic, II, IIb, IV, IVb to V in root position (including Ic to V).
    Cadences are taught and asked only in C, G, D and F major, as the
    syllabus says; chord naming uses every Grade 5 key.
18. **Marking "choose the chords".** The melody note decides which chords
    fit (in C major E fits only I; D fits II or V). *Recommendation:* a box is
    right when the chord contains its melody note; the last two boxes of a
    phrase must also make a perfect, plagal or imperfect cadence; V to IV and
    V to II are marked wrong (a weak move); several answers can be right and
    the reason names one of the others.
19. **Which transposing instruments.** *Recommendation:* clarinet in B♭,
    trumpet in B♭, clarinet in A, horn in F, cor anglais in F. Always state
    the interval in the question, as the syllabus says.
20. **Ornaments: signs and sounds.** I need you to confirm two things by eye
    and ear in the B3 screenshots and B4 recordings. *Recommendation:* the
    upper mordent is the short zigzag (main note, note above, main note); the
    lower mordent is the zigzag with a vertical stroke (main, below, main);
    the turn is above, main, below, main; the trill alternates fast with the
    note above, starting on the main note in recognition questions (the
    written-out trills in `g5-terms-01` state their start); the appoggiatura
    takes half the main note's value (two-thirds of a dotted note); the
    acciaccatura is crushed in as fast as possible on the beat.
21. **Transposition key limits.** *Recommendation:* both the written and the
    concert key stay within six sharps or flats, and the learner transposes
    with a key signature, as ABRSM does. So for clarinet in A, concert E♭
    major (written in G♭ major, six flats) is allowed, but concert A♭ major
    (written in C♭ major, seven flats) is not; for a B♭ instrument, concert F♯
    major would need G♯ major and is never asked.

**Product**

22. **Instrument facts and ranges.** Questions such as "which instrument could
    play this phrase at the same pitch" depend on ranges. *Recommendation:*
    you check `content/instruments.json` (task A6) once, row by row, before
    any lesson uses it; ranges are deliberately cautious (comfortable, not
    extreme).
23. **Hearing instruments.** The site has a piano voice only. *Recommendation:*
    no instrument sounds in Phase 3; instrument lessons teach by range,
    family and how the sound is made, with an original drawing of each
    instrument. Licensed instrument samples later, if you want them, with the
    piano samples decision (backlog 8).
24. **Pictures.** *Recommendation:* simple original line drawings (SVG) made
    for the site, no photographs or downloaded images, so there is nothing to
    licence and they theme dark and light.
25. **Sounding the new words.** *Recommendation:* *morendo*, *perdendosi*,
    *smorzando* and *a niente* are demonstrated with today's diminuendo plus
    slowing (no new engine work); *stringendo* as today's accelerando;
    *rubato* as an authored performance with small tempo changes;
    *rinforzando* plays like *sf* on the marked note.
26. **Instruments as part of the terms strand.** *Recommendation:* yes, no
    ninth strand: ABRSM groups them with terms and signs, and a new strand
    would need a new colour and meter.
27. **US terms for the new glossary.** *Recommendation:* leading note /
    "leading tone"; side drum / "snare drum"; horn / "French horn"; cor
    anglais / "English horn"; tubular bells / "chimes"; perfect cadence /
    "authentic cadence"; imperfect cadence / "half cadence"; grand stave /
    "grand staff"; all shown only behind the US switch (your ruling 20).
28. **Ledger lines in alto and tenor.** *Recommendation:* up to three, as
    your Grade 3 ruling 19, in every clef.
29. **The grand stave is read-only.** *Recommendation:* learners never write
    on two staves in Phase 3 (Grade 5 never asks them to); writing chords
    stays on one stave. Phase 4 adds the two-stave editor.
30. **The real exam is two hours.** *Recommendation:* the Grade 4 and 5 mock
    papers aim at about an hour, as the Grade 2 and 3 mocks are shorter than
    the real exam, with a note on the intro screen.

Also inherited and still open: the Grade 2-3 platform questions
(`docs/grades-2-3-platform.md` section 7) and generator questions
(`docs/generators-grades-2-3.md` section 8); none blocks this plan.

---

## 6. Later Phase 3 work (sketches and open questions only)

The handover's Phase 3 also lists the items below. They are not part of the
curriculum and are not broken into tasks here. Payments and certificates are
business decisions for the owner.

**Explorer tools** (circle of fifths, scale explorer, chord builder, interval
visualiser, score player). Free-play pages in the library, built on what
Phase 3 adds: the circle from `keySignature` and `relativeKey` for all 30 keys
(tap a key to hear its scale and see its signature in any clef); the scale
explorer from `scale` (any tonic, any form, chromatic, any clef, play along);
the chord builder from `triadOnDegree`, inversions and `romanNumeral` on a
grand stave; the interval visualiser from `intervalBetween` (two notes on
stave and keyboard, the name and semitone count updating as they move); the
score player plays any lesson passage or score with a moving cursor. Each
loads on demand (budget line of its own). *Open:* are they for everyone or
unlocked by grade; do they appear inside lessons as an "explore" step; does
using them count for anything (recommendation: no, like games).

**Guitar fretboard and MIDI input.** A fretboard component beside the
keyboard (standard tuning, frets 0 to 12, note names optional) as another way
to answer `play-keyboard`-style questions; Web MIDI input so a learner's own
keyboard can answer them. *Open:* Web MIDI does not work in Safari on iPhone
and iPad, where most learners are, so MIDI would help desktop users only; is
that worth it? Which questions should accept the fretboard (pitch only:
guitar is written an octave above sounding, a convention to rule on)?

**Readiness score.** A per-grade number from the mastery model ("Grade 5:
82% ready") built from skill strength across that grade's skills and the
learner's best mock result. *Open:* which mock score counts; whether to show a
predicted mark (recommendation: no, show "ready, nearly ready, not yet").

**Certificates.** A printable "Completed Grade 5 on Music Theory Now"
certificate. *Open (business):* who issues it and what it says (never
suggesting an ABRSM result: "aligned to", never "endorsed by"); whether it
needs an account and a real name (that conflicts with code names for under
18s); whether it costs money; how to stop forged scores (backlog 20: scores
are browser-reported).

**Payments.** Only if the business model needs them (handover section 8,
"Waiting on the owner"). *Open (business):* free, subscription after Grade 1,
school licences, or one-off per grade; who the merchant is; how a child's
account pays (parent checkout without collecting a child's data); VAT. No
design until the owner decides the model.

---

## Appendix A: new skill ids

These go into section 9 of the authoring guide (task A4). Existing ids reused
at Grades 4 and 5 keep their ids; their descriptions drop grade limits where
they mention them (`rhythm.time.quaver-beat` becomes "read and count bars in
3/8 and 4/8"; `pitch.clefs.same-note` "in any two clefs";
`pitch.transpose.octave` "between any two clefs").

| Skill id | The learner can |
| --- | --- |
| `rhythm.time.dotted-minim-beat` | read and count bars in 6/4 and 9/4 |
| `rhythm.time.dotted-quaver-beat` | read and count bars in 6/16, 9/16 and 12/16 |
| `rhythm.grouping.new-metres` | beam notes and write rests correctly in 4/8, 6/4, 9/4, 6/16, 9/16 and 12/16 |
| `rhythm.note-values.double-dotted` | read double-dotted notes and rests and say how long they last |
| `rhythm.note-values.duplet` | read duplets and say how long a duplet group lasts |
| `rhythm.perform.duplet` | tap rhythms that include duplets (pending Q5) |
| `rhythm.time.rewrite-metre` | rewrite a bar between simple time with triplets and compound time, or compound time with duplets and simple time |
| `rhythm.time.irregular` | read 5/4, 7/4, 5/8 and 7/8 and say how a bar is grouped |
| `rhythm.grouping.irregular` | beam notes and write rests to show the grouping of an irregular bar |
| `rhythm.perform.irregular` | tap rhythms in 5/4 and 7/8 (pending Q5) |
| `rhythm.note-values.irregular-divisions` | read quintuplets and sextuplets and say how long the group lasts |
| `pitch.alto.read` | name notes in the alto clef |
| `pitch.alto.write` | write notes in the alto clef |
| `pitch.tenor.read` | name notes in the tenor clef |
| `pitch.tenor.write` | write notes in the tenor clef |
| `pitch.accidentals.double` | read and write double sharps and double flats and cancel them |
| `pitch.enharmonic.equivalent` | give the enharmonic equivalent of a note |
| `pitch.transpose.instrument` | say what a note written for an instrument in B♭, A or F sounds, and the reverse |
| `pitch.transpose.instrument-key` | transpose a short melody to or from concert pitch with its key signature |
| `scales-keys.major.b` | write and play the scale of B major |
| `scales-keys.major.d-flat` | write and play the scale of D♭ major |
| `scales-keys.major.f-sharp` | write and play the scale of F♯ major |
| `scales-keys.major.g-flat` | write and play the scale of G♭ major |
| `scales-keys.minor.five-or-six` | write and play minor scales with five or six sharps or flats, including double sharps |
| `scales-keys.key.enharmonic` | recognise keys that sound the same and are written differently |
| `scales-keys.degrees.technical-names` | name every degree of a scale by its technical name |
| `scales-keys.chromatic.build` | write and play a chromatic scale from any note |
| `scales-keys.chromatic.check` | decide whether a written chromatic scale is correctly spelled |
| `intervals.any.name` | name the interval between any two notes |
| `intervals.any.write` | write the note a named interval above any note |
| `intervals.quality.augmented-diminished` | recognise and name augmented and diminished intervals |
| `intervals.compound.name` | name intervals larger than an octave |
| `intervals.compound.write` | write compound intervals above any note |
| `harmony.primary.build` | build the triads on I, IV and V in any key of the grade |
| `harmony.primary.identify` | name a root-position triad as I, IV or V |
| `harmony.chords.spread` | recognise a chord whose notes are spread over two staves and doubled |
| `harmony.chords.supertonic` | build and name the chord on II |
| `harmony.inversions.first` | build and name first-inversion chords (b) |
| `harmony.inversions.second` | build and name second-inversion chords (c) |
| `harmony.chords.name-in-score` | name a chord in a piano score by its numeral and position |
| `harmony.cadences.perfect` | recognise a perfect cadence |
| `harmony.cadences.plagal-imperfect` | recognise plagal and imperfect cadences |
| `harmony.cadences.hear` | hear the difference between perfect, plagal and imperfect cadences |
| `harmony.cadences.name` | name a cadence in a score |
| `harmony.cadences.choose-chords` | choose chords for the cadence points of a melody |
| `terms.ornaments.recognise` | recognise and name the trill, turn, mordents, acciaccatura and appoggiatura |
| `terms.ornaments.from-written-out` | choose the ornament sign that replaces written-out notes |
| `terms.expression.french` | give the meaning of the French terms of Grade 4 |
| `terms.expression.german` | give the meaning of the German terms of Grade 5 |
| `terms.instruments.families` | name the instruments of the orchestra and their families |
| `terms.instruments.directions` | read the directions for string players and pianists |
| `terms.instruments.voices` | name the voice types and order them by range |
| `terms.instruments.sound` | say how an instrument makes its sound, and whether it has a definite pitch |
| `terms.instruments.clefs-and-ranges` | say which clef an instrument reads, whether it transposes, and which could play a line |
| `score-reading.piano.read` | find bars, hands, chords and signs in a piano score on two staves |
| `score-reading.passage.harmony` | find the chords and cadences in a passage |

## Appendix B: new glossary entries

Ids are the UK term in kebab-case. "Same" means no `us` field. "Italian",
"French" and "German" mean `language` `it`, `fr` or `de` and no `us` field.

**Grade 4 (`content/glossary/4.json`)**

| Id | UK term | US |
| --- | --- | --- |
| `double-dotted-note` | double-dotted note | same |
| `duplet` | duplet | same |
| `c-clef` | C clef | same |
| `alto-clef` | alto clef | same |
| `double-sharp` | double sharp | same |
| `double-flat` | double flat | same |
| `enharmonic` | enharmonic (enharmonic equivalent) | same |
| `supertonic` | supertonic | same |
| `mediant` | mediant | same |
| `subdominant` | subdominant | same |
| `dominant` | dominant | same |
| `submediant` | submediant | same |
| `leading-note` | leading note | leading tone (Q27) |
| `chromatic-scale` | chromatic scale | same |
| `augmented-interval` | augmented (interval) | same |
| `diminished-interval` | diminished (interval) | same |
| `root` | root (of a chord) | same |
| `root-position` | root position | same |
| `primary-triad` | primary triad | same |
| `ornament` | ornament | same |
| `trill` | trill | same |
| `turn` | turn | same |
| `upper-mordent` | upper mordent | same |
| `lower-mordent` | lower mordent | same |
| `acciaccatura` | acciaccatura | Italian |
| `appoggiatura` | appoggiatura | Italian |
| `affettuoso` | affettuoso | Italian |
| `amabile` | amabile | Italian |
| `appassionato` | appassionato | Italian |
| `mesto` | mesto | Italian |
| `misterioso` | misterioso | Italian |
| `con-brio` | con brio | Italian |
| `deciso` | deciso | Italian |
| `ritmico` | ritmico | Italian |
| `assai` | assai | Italian |
| `come-prima` | come prima | Italian |
| `larghetto` | larghetto | Italian |
| `stringendo` | stringendo | Italian |
| `rubato` | rubato (tempo rubato) | Italian |
| `tempo-comodo` | tempo comodo (comodo) | Italian |
| `anime` | animé | French |
| `douce` | douce | French |
| `lent` | lent | French |
| `modere` | modéré | French |
| `retenu` | retenu | French |
| `vite` | vite | French |
| `orchestra` | orchestra | same |
| `strings` | strings (string family) | same |
| `violin` | violin | same |
| `viola` | viola | same |
| `cello` | cello | same |
| `double-bass` | double bass | same |
| `woodwind` | woodwind | same |
| `flute` | flute | same |
| `oboe` | oboe | same |
| `clarinet` | clarinet | same |
| `bassoon` | bassoon | same |
| `brass` | brass | same |
| `trumpet` | trumpet | same |
| `horn` | horn | French horn (Q27) |
| `trombone` | trombone | same |
| `tuba` | tuba | same |
| `percussion` | percussion | same |
| `timpani` | timpani | same |
| `side-drum` | side drum | snare drum (Q27) |
| `bass-drum` | bass drum | same |
| `cymbals` | cymbals | same |
| `pizzicato` | pizzicato (pizz.) | Italian (Q2) |
| `arco` | arco | Italian (Q2) |
| `con-sordino` | con sordino (senza sordino) | Italian (Q2) |
| `una-corda` | una corda, tre corde | Italian (Q2) |
| `pedal-mark` | Ped. (pedal mark) | same (Q2) |
| `mano-destra` | m.d., m.s. (mano destra, mano sinistra) | Italian (Q2) |
| `grand-stave` | grand stave | grand staff (Q27) |
| `brace` | brace | same |

**Grade 5 (`content/glossary/5.json`)**

| Id | UK term | US |
| --- | --- | --- |
| `irregular-time` | irregular time (irregular time signature) | same |
| `quintuplet` | quintuplet | same |
| `sextuplet` | sextuplet | same |
| `irregular-division` | irregular division (tuplet) | same |
| `tenor-clef` | tenor clef | same |
| `transposing-instrument` | transposing instrument | same |
| `concert-pitch` | concert pitch | same |
| `compound-interval` | compound interval | same |
| `simple-interval` | simple interval | same |
| `inversion` | inversion (of a chord) | same |
| `first-inversion` | first inversion | same |
| `second-inversion` | second inversion | same |
| `cadence` | cadence | same |
| `perfect-cadence` | perfect cadence | authentic cadence (Q27) |
| `plagal-cadence` | plagal cadence | same |
| `imperfect-cadence` | imperfect cadence | half cadence (Q27) |
| `grace-note` | grace note | same (Q2) |
| `arpeggiation` | arpeggiation (spread chord) | same (Q2) |
| `a-niente` | a niente | Italian |
| `morendo` | morendo | Italian |
| `perdendosi` | perdendosi | Italian |
| `smorzando` | smorzando (smorz.) | Italian |
| `sotto-voce` | sotto voce | Italian |
| `cantando` | cantando | Italian |
| `sonoro` | sonoro | Italian |
| `con-dolore` | con dolore | Italian |
| `doloroso` | doloroso | Italian |
| `con-spirito` | con spirito | Italian |
| `largamente` | largamente | Italian |
| `ad-libitum` | ad libitum (ad lib.) | Italian |
| `quasi` | quasi | Italian |
| `attacca` | attacca | Italian |
| `rinforzando` | rinforzando (rf, rfz, rinf.) | Italian |
| `langsam` | langsam | German |
| `lebhaft` | lebhaft | German |
| `massig` | mässig | German |
| `ruhig` | ruhig | German |
| `schnell` | schnell | German |
| `traurig` | traurig | German |
| `soprano` | soprano | same |
| `mezzo-soprano` | mezzo-soprano | same |
| `alto-voice` | alto (voice) | same |
| `tenor-voice` | tenor (voice) | same |
| `baritone` | baritone | same |
| `bass-voice` | bass (voice) | same |
| `piccolo` | piccolo | same |
| `cor-anglais` | cor anglais | English horn (Q27) |
| `harp` | harp | same |
| `celesta` | celesta | same |
| `single-reed` | single reed | same |
| `double-reed` | double reed | same |
| `definite-pitch` | definite pitch | same |
| `xylophone` | xylophone | same |
| `glockenspiel` | glockenspiel | same |
| `marimba` | marimba | same |
| `vibraphone` | vibraphone | same |
| `tubular-bells` | tubular bells | chimes (Q27) |
| `indefinite-pitch` | indefinite pitch | same |
| `triangle` | triangle | same |
| `tambourine` | tambourine | same |
| `castanets` | castanets | same |
| `tam-tam` | tam-tam | same |

Ids checked against every existing glossary file (`start`, `1`, `2`, `3`) on
22 December 2026: none of the above exists. `alla-breve`, `breve`,
`compound-time`, `transpose`, `tonic`, `degree`, `triad`, `chord`,
`interval`, `semitone` already exist and are linked, not repeated. The voice
ids carry `-voice` so they never collide with `alto-clef` and `tenor-clef`.
"A leading tone", "a half cadence", "an English horn" and "an authentic
cadence" all read correctly after "a" or "an" (guide section 7, rule 4), but
glossary text must write "an English horn".

## Appendix C: what was engine-checked

On 22 December 2026 three throwaway scripts (in `/tmp`, not committed)
imported `src/engine/pitch` and `src/engine/rhythm` and printed every musical
example in this document. No example above was typed from memory.

- **Keys:** `keySignature` of B, D♭, F♯, G♭, C♯, C♭ major and G♯, B♭, D♯, E♭
  minor; `relativeKey` of B, D♭, F♯, G♭ major; major scales of B, D♭, F♯,
  G♭; harmonic, melodic up and melodic down of G♯, D♯, B♭, E♭ minor.
- **Chromatic:** `scale(..., 'chromatic')` up and down on C, D, F♯, E♭, B♭, A.
- **Accidentals:** MIDI of F𝄪4; `enharmonicallyEqual` for F♯/G♭, C♯/D♭,
  B/C♭, D♯/E♭, G♯/A♭, E♯/F, B♯/C, F𝄪/G, C𝄫/B♭, E𝄫/D; `comparePitch(B♯3, C4)`;
  `displayPitchClass(C𝄫)`.
- **Intervals:** `intervalBetween` and `intervalName` for F–B, B–F, C–G♯,
  E–D♭, D–C♯, G♯–F, E♭–A, E–F, B–C, D–G♯, C♯–B, F𝄪–G♯, A♯–F𝄪 and the
  compound pairs C4–E5, C4–D5, C4–G5, C4–F♯5, A3–C5, C4–G♯5, E4–B♭5, C4–C6,
  F4–A5, G3–D5, D4–C♯6, E4–A♯5, B♭3–C5, A3–E♭5; semitone counts; the two
  doubly altered pairs that throw; `transpose` for an augmented 12th, perfect
  12th, minor 7th, minor 3rd, diminished 7th, augmented 2nd and diminished 4th.
- **Chords:** `triadOnDegree`, `triadPitches` and `romanNumeral` for degrees
  1, 2, 4, 5 in all three positions in C, D, B major and A, C, F♯ minor; I, IV
  and V of B, D♭ major and G♯, B♭, E, C minor; II and IIb in A, D, E, C minor;
  `romanNumeral` of G major in A minor (throws); `identifyTriad` with three
  notes (works) and four (null); which of I, II, IV and V contain each scale
  note in C, G, D and F major; the cadence chords V–I, IV–I, I–V, II–V, IV–V
  in C, Ic–V–I in G, IIb–V–I in D, IVb and Vb in F.
- **Transposition:** concert to written and back for B♭, A and F instruments
  in F, G minor, D, A, G, B♭, E, C, E♭, A♭ and F♯ major (the last throws); two
  melodies.
- **Clefs:** `stavePosition` of C4, A3, E4, G4, D3, B3 in all four clefs;
  positions 0 to 8 and the −6 and 14 limits in alto and tenor;
  `keySignaturePositions` for +5, +6, −6 in alto and tenor and +6 in treble.
- **Degrees:** every `degreeName`; the leading note of B major (A♯); the
  submediant of F♯ minor (D); the subdominant triad of F♯ minor (B minor).
- **Rhythm:** `metreKind`, `metreName`, `beatInfo`, `describeBeat` for 6/4,
  9/4, 12/4, 6/16, 9/16, 12/16, 2/8, 4/8, 5/4, 7/4, 5/8, 7/8 (the irregular
  four throw); `beamGroups` for 5/8, 7/8, 5/4 quavers and 12/16
  semiquavers; `groupingProblems` for 5/8, 5/4, 6/4, 9/4 bars;
  `restsToFill` in 7/8 and 5/4; `onsetTimes` in 5/8; duplet, quintuplet and
  sextuplet bar lengths, `tupletGroups` and beams; double-dotted lengths and
  names (UK and US); the breve's length.

**Not checked by running:** anything that does not exist yet (the outputs of
new generators, B1's irregular beaming, B2's cadence and chromatic functions,
ornament realisations); how alto and tenor clefs, double accidentals and key
signatures to six actually look in a browser (only jsdom tests draw them
today); the instrument ranges (A6, owner question 22).
