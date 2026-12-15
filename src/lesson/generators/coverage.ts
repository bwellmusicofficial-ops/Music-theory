/**
 * Which skills each generator can serve. Grade 1 entries mirror section 1 of
 * docs/generators-grade-1.md; Grade 2 and 3 entries mirror section 1 of
 * docs/generators-grades-2-3.md (their full skill lists, as in that doc's quick
 * reference). coverage.test.ts keeps the docs and this map in step.
 * The last four ids are the Start here skills of the authoring guide.
 */
export const GENERATOR_SKILLS: Readonly<Record<string, readonly string[]>> = {
  'name-note-on-stave': [
    'pitch.treble.lines',
    'pitch.treble.spaces',
    'pitch.treble.ledger',
    'pitch.treble.two-ledger',
    'pitch.treble.many-ledger',
    'pitch.bass.lines',
    'pitch.bass.spaces',
    'pitch.bass.ledger',
    'pitch.bass.two-ledger',
    'pitch.bass.many-ledger',
    'pitch.accidentals.read',
    'pitch.accidentals.write',
  ],
  'tap-note-values': [
    'rhythm.pulse.steady',
    'rhythm.perform.crotchet-minim',
    'rhythm.perform.semibreve',
    'rhythm.perform.quaver',
    'rhythm.perform.semiquaver',
    'rhythm.perform.dotted',
    'rhythm.perform.triple-time',
    'rhythm.perform.minim-beat',
    'rhythm.perform.triplet',
    'rhythm.perform.compound',
  ],
  'choose-note-value': [
    'rhythm.note-values.crotchet-minim',
    'rhythm.note-values.semibreve',
    'rhythm.note-values.quaver',
    'rhythm.note-values.semiquaver',
    'rhythm.note-values.compare',
    'rhythm.note-values.breve',
    'rhythm.note-values.demisemiquaver',
    'rhythm.rests.values',
    'rhythm.rests.whole-bar',
  ],
  'match-note-values': [
    'rhythm.note-values.crotchet-minim',
    'rhythm.note-values.semibreve',
    'rhythm.note-values.quaver',
    'rhythm.note-values.semiquaver',
    'rhythm.note-values.dotted',
    'rhythm.note-values.breve',
    'rhythm.note-values.demisemiquaver',
    'rhythm.rests.values',
  ],
  'order-note-values': [
    'rhythm.note-values.semibreve',
    'rhythm.note-values.dotted',
    'rhythm.note-values.compare',
    'rhythm.note-values.breve',
    'rhythm.note-values.demisemiquaver',
    'rhythm.rests.values',
  ],
  'count-beats': [
    'rhythm.note-values.dotted',
    'rhythm.note-values.compare',
    'rhythm.note-values.demisemiquaver',
    'rhythm.ties.read',
    'rhythm.time.read-signature',
    'rhythm.time.identify',
    'rhythm.time.minim-beat',
    'rhythm.time.quaver-beat',
    'rhythm.time.compound',
    'rhythm.time.classify',
  ],
  'complete-the-bar': [
    'rhythm.note-values.dotted',
    'rhythm.rests.values',
    'rhythm.time.complete-bar',
    'rhythm.time.minim-beat',
    'rhythm.time.quaver-beat',
    'rhythm.time.compound',
    'rhythm.grouping.minim-and-quaver-beats',
    'rhythm.grouping.compound',
  ],
  'spot-the-bar': [
    'rhythm.time.read-signature',
    'rhythm.time.complete-bar',
    'rhythm.time.minim-beat',
    'rhythm.time.quaver-beat',
    'rhythm.time.compound',
  ],
  'place-bar-lines': [
    'rhythm.time.add-bar-lines',
  ],
  'fix-beaming': [
    'rhythm.grouping.beams',
    'rhythm.grouping.minim-and-quaver-beats',
    'rhythm.grouping.compound',
  ],
  'write-key-signature': [
    'scales-keys.signature.write',
  ],
  'tap-rests-and-ties': [
    'rhythm.perform.rests',
    'rhythm.perform.ties',
  ],
  'same-note-other-clef': [
    'pitch.clefs.same-note',
    'pitch.clefs.compare',
  ],
  'choose-clef': [
    'pitch.clefs.choose',
  ],
  'octave-transpose': [
    'pitch.transpose.octave',
  ],
  'play-written-note': [
    'pitch.treble.lines',
    'pitch.treble.spaces',
    'pitch.treble.ledger',
    'pitch.treble.two-ledger',
    'pitch.treble.many-ledger',
    'pitch.bass.lines',
    'pitch.bass.spaces',
    'pitch.bass.ledger',
    'pitch.bass.two-ledger',
    'pitch.bass.many-ledger',
    'pitch.keyboard.find-notes',
    'pitch.accidentals.read',
  ],
  'keyboard-find': [
    'pitch.keyboard.find-notes',
    'pitch.steps.semitone',
    'pitch.steps.tone',
    'pitch.keyboard.layout',
  ],
  'play-scale-or-triad': [
    'scales-keys.major.c',
    'scales-keys.major.g',
    'scales-keys.major.d',
    'scales-keys.major.f',
    'scales-keys.major.a',
    'scales-keys.major.b-flat',
    'scales-keys.major.e-flat',
    'scales-keys.major.e',
    'scales-keys.major.a-flat',
    'scales-keys.minor.harmonic',
    'scales-keys.minor.melodic',
    'scales-keys.degrees.number',
    'scales-keys.degrees.minor',
    'harmony.tonic-triad.build',
    'harmony.tonic-triad.minor',
  ],
  'term-meaning': [
    'terms.dynamics.signs',
    'terms.tempo.italian',
    'terms.expression.italian',
    'terms.articulation.signs',
    'terms.signs.repeats-and-pauses',
  ],
  'tone-or-semitone': [
    'pitch.steps.semitone',
    'pitch.steps.tone',
    'scales-keys.major.pattern',
    'scales-keys.minor.harmonic',
  ],
  'accidental-lasts': [
    'pitch.accidentals.bar-rule',
  ],
  'key-facts': [
    'scales-keys.major.c',
    'scales-keys.major.g',
    'scales-keys.major.d',
    'scales-keys.major.f',
    'scales-keys.major.a',
    'scales-keys.major.b-flat',
    'scales-keys.major.e-flat',
    'scales-keys.major.e',
    'scales-keys.major.a-flat',
    'scales-keys.signature.read',
    'scales-keys.signature.read-minor',
    'scales-keys.minor.relative',
    'scales-keys.key.identify',
    'scales-keys.degrees.number',
    'scales-keys.degrees.minor',
    'harmony.tonic-triad.identify',
    'harmony.tonic-triad.minor',
  ],
  'spot-scale-note': [
    'scales-keys.major.c',
    'scales-keys.major.g',
    'scales-keys.major.d',
    'scales-keys.major.f',
    'scales-keys.major.a',
    'scales-keys.major.b-flat',
    'scales-keys.major.e-flat',
    'scales-keys.major.e',
    'scales-keys.major.a-flat',
    'scales-keys.signature.read',
    'scales-keys.minor.harmonic',
    'scales-keys.minor.melodic',
  ],
  'needs-accidental': [
    'scales-keys.accidentals.needed',
  ],
  'major-or-minor-by-ear': [
    'intervals.quality.hear',
    'intervals.quality.perfect',
    'harmony.tonic-triad.minor',
    'scales-keys.key.identify',
  ],
  'rewrite-values': [
    'rhythm.time.rewrite-values',
  ],
  'interval-by-number': [
    'intervals.number.read',
  ],
  'interval-place': [
    'intervals.number.write',
  ],
  'interval-quality': [
    'intervals.quality.perfect',
    'intervals.quality.major-minor',
  ],
  'interval-write': [
    'intervals.number.write',
    'intervals.quality.write',
  ],
  'triad-complete': [
    'harmony.tonic-triad.build',
    'harmony.tonic-triad.minor',
  ],
  'scale-complete': [
    'scales-keys.major.a',
    'scales-keys.major.b-flat',
    'scales-keys.major.e-flat',
    'scales-keys.major.e',
    'scales-keys.major.a-flat',
    'scales-keys.minor.harmonic',
    'scales-keys.minor.melodic',
  ],
  'contrast-by-ear': [
    'intervals.number.hear',
    'pitch.high-low.hear',
    'pitch.direction.hear',
    'rhythm.long-short.hear',
  ],
};

export const START_HERE_SKILLS: readonly string[] = [
  'pitch.high-low.hear',
  'pitch.direction.hear',
  'rhythm.long-short.hear',
  'pitch.keyboard.layout',
  // Authored only: no generator yet.
  'rhythm.perform.patterns',
  'pitch.keyboard.note-names',
];

/**
 * Grade 2 and 3 skills that are in the authoring guide but have no generator yet
 * (plan Appendix A). They are proposed, not covered. `coverage.test.ts` checks that no
 * generator in GENERATOR_SKILLS declares one of them. When a generator is built,
 * move its id from here into that generator's GENERATOR_SKILLS entry and into the
 * doc's covered table. What remains here is authored only (see section 1 of the
 * Grade 2-3 doc) or has no skill id yet (natural minor).
 */
export const PROPOSED_SKILLS: readonly string[] = [
  'rhythm.time.symbols',
  'rhythm.note-values.triplet',
  'scales-keys.minor.natural',
  'terms.words.modifiers',
  'terms.signs.octave',
  'terms.signs.bars-and-endings',
  'score-reading.passage.key-and-shape',
];
