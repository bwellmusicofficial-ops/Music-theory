/**
 * Which skills each generator can serve. Mirrors section 1 of
 * docs/generators-grade-1.md; coverage.test.ts keeps the two in step.
 * The last four ids are the Start here skills of the authoring guide.
 */
export const GENERATOR_SKILLS: Readonly<Record<string, readonly string[]>> = {
  'name-note-on-stave': [
    'pitch.treble.lines',
    'pitch.treble.spaces',
    'pitch.treble.ledger',
    'pitch.bass.lines',
    'pitch.bass.spaces',
    'pitch.bass.ledger',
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
  ],
  'choose-note-value': [
    'rhythm.note-values.crotchet-minim',
    'rhythm.note-values.semibreve',
    'rhythm.note-values.quaver',
    'rhythm.note-values.semiquaver',
    'rhythm.note-values.compare',
    'rhythm.rests.values',
    'rhythm.rests.whole-bar',
  ],
  'match-note-values': [
    'rhythm.note-values.crotchet-minim',
    'rhythm.note-values.semibreve',
    'rhythm.note-values.quaver',
    'rhythm.note-values.semiquaver',
    'rhythm.note-values.dotted',
    'rhythm.rests.values',
  ],
  'order-note-values': [
    'rhythm.note-values.semibreve',
    'rhythm.note-values.dotted',
    'rhythm.note-values.compare',
    'rhythm.rests.values',
  ],
  'count-beats': [
    'rhythm.note-values.dotted',
    'rhythm.note-values.compare',
    'rhythm.ties.read',
    'rhythm.time.read-signature',
    'rhythm.time.identify',
  ],
  'complete-the-bar': [
    'rhythm.note-values.dotted',
    'rhythm.rests.values',
    'rhythm.time.complete-bar',
  ],
  'spot-the-bar': [
    'rhythm.time.read-signature',
    'rhythm.time.complete-bar',
  ],
  'place-bar-lines': [
    'rhythm.time.add-bar-lines',
  ],
  'fix-beaming': [
    'rhythm.grouping.beams',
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
  ],
  // Skills for the two Grade 2 and 3 pitch generators below are declared by task C5 (coverage map).
  'choose-clef': [],
  'octave-transpose': [],
  'play-written-note': [
    'pitch.treble.lines',
    'pitch.treble.spaces',
    'pitch.treble.ledger',
    'pitch.bass.lines',
    'pitch.bass.spaces',
    'pitch.bass.ledger',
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
    'scales-keys.degrees.number',
    'harmony.tonic-triad.build',
  ],
  'tone-or-semitone': [
    'pitch.steps.semitone',
    'pitch.steps.tone',
    'scales-keys.major.pattern',
  ],
  'accidental-lasts': [
    'pitch.accidentals.bar-rule',
  ],
  'key-facts': [
    'scales-keys.major.c',
    'scales-keys.major.g',
    'scales-keys.major.d',
    'scales-keys.major.f',
    'scales-keys.signature.read',
    'scales-keys.degrees.number',
    'harmony.tonic-triad.identify',
  ],
  'spot-scale-note': [
    'scales-keys.major.c',
    'scales-keys.major.g',
    'scales-keys.major.d',
    'scales-keys.major.f',
    'scales-keys.signature.read',
  ],
  'interval-by-number': [
    'intervals.number.read',
  ],
  'interval-place': [
    'intervals.number.write',
  ],
  'contrast-by-ear': [
    'intervals.number.hear',
    'pitch.high-low.hear',
    'pitch.direction.hear',
    'rhythm.long-short.hear',
  ],
  // Grade 2 and 3 generators. Their skills (docs/generators-grades-2-3.md section 1) are still in
  // PROPOSED_SKILLS: task C5 moves them here with the quick-reference rows and the doc's covered table.
  // needs-accidental serves scales-keys.accidentals.needed; major-or-minor-by-ear serves
  // intervals.quality.hear, intervals.quality.perfect, harmony.tonic-triad.minor and scales-keys.key.identify.
  'needs-accidental': [],
  'major-or-minor-by-ear': [],
  // rewrite-values serves rhythm.time.rewrite-values (task C1b), moved from PROPOSED_SKILLS by task C5.
  'rewrite-values': [],
  // C4: interval-quality (intervals.quality.perfect, intervals.quality.major-minor), interval-write (intervals.number.write,
  // intervals.quality.write), triad-complete (harmony.tonic-triad.build, harmony.tonic-triad.minor) and scale-complete
  // (scales-keys.major.a to a-flat, scales-keys.minor.harmonic, scales-keys.minor.melodic) are declared by task C5.
  'interval-quality': [],
  'interval-write': [],
  'triad-complete': [],
  'scale-complete': [],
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
 * doc's covered table.
 */
export const PROPOSED_SKILLS: readonly string[] = [
  'rhythm.time.minim-beat',
  'rhythm.time.quaver-beat',
  'rhythm.time.symbols',
  'rhythm.time.rewrite-values',
  'rhythm.time.compound',
  'rhythm.time.classify',
  'rhythm.note-values.breve',
  'rhythm.note-values.triplet',
  'rhythm.note-values.demisemiquaver',
  'rhythm.grouping.minim-and-quaver-beats',
  'rhythm.grouping.compound',
  'rhythm.perform.minim-beat',
  'rhythm.perform.triplet',
  'rhythm.perform.compound',
  'pitch.treble.two-ledger',
  'pitch.bass.two-ledger',
  'pitch.treble.many-ledger',
  'pitch.bass.many-ledger',
  'pitch.clefs.choose',
  'pitch.clefs.compare',
  'pitch.transpose.octave',
  'scales-keys.major.a',
  'scales-keys.major.b-flat',
  'scales-keys.major.e-flat',
  'scales-keys.major.e',
  'scales-keys.major.a-flat',
  'scales-keys.minor.relative',
  'scales-keys.minor.natural',
  'scales-keys.minor.harmonic',
  'scales-keys.minor.melodic',
  'scales-keys.signature.read-minor',
  'scales-keys.key.identify',
  'scales-keys.accidentals.needed',
  'scales-keys.degrees.minor',
  'intervals.quality.perfect',
  'intervals.quality.major-minor',
  'intervals.quality.write',
  'intervals.quality.hear',
  'harmony.tonic-triad.minor',
  'terms.words.modifiers',
  'terms.signs.octave',
  'terms.signs.bars-and-endings',
  'score-reading.passage.key-and-shape',
];
