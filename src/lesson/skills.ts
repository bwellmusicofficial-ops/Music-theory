/**
 * Every skill id, with its strand and its "The learner can ..." description.
 *
 * GENERATED from the tables in section 9 of docs/lesson-authoring-guide.md by
 * `node scripts/generate-skills.mjs`. Do not edit by hand: edit the guide and
 * run the script. `skills.test.ts` fails if the two drift apart.
 */

import { SKILL_LABELS } from './skill-labels';
import type { Strand } from './schema';

export interface SkillInfo {
  readonly id: string;
  readonly strand: Strand;
  /** "The learner can ..." */
  readonly description: string;
}

export const SKILLS = [
  { id: "pitch.high-low.hear", strand: "pitch", description: "The learner can hear which of two sounds is higher" },
  { id: "pitch.direction.hear", strand: "pitch", description: "The learner can hear whether a tune goes up, goes down or stays the same" },
  { id: "pitch.keyboard.layout", strand: "pitch", description: "The learner can find their way around the keyboard by the pattern of black keys" },
  { id: "rhythm.long-short.hear", strand: "rhythm", description: "The learner can hear which of two sounds is longer" },
  { id: "rhythm.perform.patterns", strand: "rhythm", description: "The learner can copy a short pattern of long and short sounds by tapping" },
  { id: "pitch.keyboard.note-names", strand: "pitch", description: "The learner can name the white keys A to G" },
  { id: "rhythm.pulse.steady", strand: "rhythm", description: "The learner can keep and recognise a steady pulse" },
  { id: "rhythm.note-values.crotchet-minim", strand: "rhythm", description: "The learner can recognise crotchets and minims and say how long they last" },
  { id: "rhythm.note-values.semibreve", strand: "rhythm", description: "The learner can recognise the semibreve and its length" },
  { id: "rhythm.note-values.quaver", strand: "rhythm", description: "The learner can recognise quavers, single and beamed" },
  { id: "rhythm.note-values.semiquaver", strand: "rhythm", description: "The learner can recognise semiquavers, single and beamed" },
  { id: "rhythm.note-values.dotted", strand: "rhythm", description: "The learner can work out the length of a dotted note" },
  { id: "rhythm.note-values.compare", strand: "rhythm", description: "The learner can order and exchange note values (2 quavers = 1 crotchet)" },
  { id: "rhythm.rests.values", strand: "rhythm", description: "The learner can match each rest to its note value and length" },
  { id: "rhythm.rests.whole-bar", strand: "rhythm", description: "The learner can use the semibreve rest for a whole silent bar" },
  { id: "rhythm.ties.read", strand: "rhythm", description: "The learner can read a tie and add up its length" },
  { id: "rhythm.time.read-signature", strand: "rhythm", description: "The learner can say what the two numbers of a time signature mean" },
  { id: "rhythm.time.complete-bar", strand: "rhythm", description: "The learner can complete a bar in 2/4, 3/4 or 4/4" },
  { id: "rhythm.time.add-bar-lines", strand: "rhythm", description: "The learner can find where the bar lines go" },
  { id: "rhythm.time.identify", strand: "rhythm", description: "The learner can work out the time signature of a passage" },
  { id: "rhythm.grouping.beams", strand: "rhythm", description: "The learner can beam quavers and semiquavers in beats" },
  { id: "rhythm.grouping.bar-conventions", strand: "rhythm", description: "The learner can write notes, rests and ties so the beats and the middle of the bar can be seen" },
  { id: "rhythm.perform.crotchet-minim", strand: "rhythm", description: "The learner can tap rhythms of crotchets and minims" },
  { id: "rhythm.perform.semibreve", strand: "rhythm", description: "The learner can tap rhythms that include semibreves" },
  { id: "rhythm.perform.quaver", strand: "rhythm", description: "The learner can tap rhythms that include quavers" },
  { id: "rhythm.perform.semiquaver", strand: "rhythm", description: "The learner can tap rhythms that include semiquavers" },
  { id: "rhythm.perform.dotted", strand: "rhythm", description: "The learner can tap rhythms that include dotted notes" },
  { id: "rhythm.perform.rests", strand: "rhythm", description: "The learner can tap rhythms that include rests" },
  { id: "rhythm.perform.ties", strand: "rhythm", description: "The learner can tap rhythms that include ties" },
  { id: "rhythm.perform.triple-time", strand: "rhythm", description: "The learner can tap rhythms in 3/4 and feel the strong first beat" },
  { id: "pitch.treble.lines", strand: "pitch", description: "The learner can name and place notes on treble clef lines" },
  { id: "pitch.treble.spaces", strand: "pitch", description: "The learner can name and place notes in treble clef spaces" },
  { id: "pitch.treble.ledger", strand: "pitch", description: "The learner can read middle C and the notes just outside the treble stave" },
  { id: "pitch.bass.lines", strand: "pitch", description: "The learner can name and place notes on bass clef lines" },
  { id: "pitch.bass.spaces", strand: "pitch", description: "The learner can name and place notes in bass clef spaces" },
  { id: "pitch.bass.ledger", strand: "pitch", description: "The learner can read middle C and the notes just outside the bass stave" },
  { id: "pitch.clefs.same-note", strand: "pitch", description: "The learner can match a note in treble clef to the same note in bass clef" },
  { id: "pitch.keyboard.find-notes", strand: "pitch", description: "The learner can find a written note on the keyboard" },
  { id: "pitch.accidentals.read", strand: "pitch", description: "The learner can name a note with a sharp, flat or natural" },
  { id: "pitch.accidentals.write", strand: "pitch", description: "The learner can put a sharp, flat or natural in the right place" },
  { id: "pitch.accidentals.bar-rule", strand: "pitch", description: "The learner can know an accidental lasts until the next bar line" },
  { id: "pitch.steps.semitone", strand: "pitch", description: "The learner can find and recognise a semitone" },
  { id: "pitch.steps.tone", strand: "pitch", description: "The learner can find and recognise a tone" },
  { id: "scales-keys.major.pattern", strand: "scales-keys", description: "The learner can give the tone and semitone pattern of a major scale" },
  { id: "scales-keys.major.c", strand: "scales-keys", description: "The learner can write and play the scale of C major" },
  { id: "scales-keys.major.g", strand: "scales-keys", description: "The learner can write and play the scale of G major" },
  { id: "scales-keys.major.d", strand: "scales-keys", description: "The learner can write and play the scale of D major" },
  { id: "scales-keys.major.f", strand: "scales-keys", description: "The learner can write and play the scale of F major" },
  { id: "scales-keys.signature.read", strand: "scales-keys", description: "The learner can name the key from a key signature (C, G, D, F major)" },
  { id: "scales-keys.signature.write", strand: "scales-keys", description: "The learner can write those key signatures in treble and bass clef" },
  { id: "scales-keys.degrees.number", strand: "scales-keys", description: "The learner can number the degrees of a scale, 1st to 8th" },
  { id: "intervals.number.read", strand: "intervals", description: "The learner can name an interval above the key note by number, 2nd to 8th" },
  { id: "intervals.number.write", strand: "intervals", description: "The learner can write the note a given interval above the key note" },
  { id: "intervals.number.hear", strand: "intervals", description: "The learner can tell a step from a jump, and a small jump from a big one, by ear" },
  { id: "harmony.tonic-triad.build", strand: "harmony", description: "The learner can build the tonic triad of C, G, D or F major" },
  { id: "harmony.tonic-triad.identify", strand: "harmony", description: "The learner can name the key of a written tonic triad" },
  { id: "terms.dynamics.signs", strand: "terms", description: "The learner can give the meaning of dynamic signs and words (*p*, *f*, *cresc.*)" },
  { id: "terms.tempo.italian", strand: "terms", description: "The learner can give the meaning of Grade 1 tempo words" },
  { id: "terms.expression.italian", strand: "terms", description: "The learner can give the meaning of Grade 1 expression words (*cantabile*, *dolce*)" },
  { id: "terms.articulation.signs", strand: "terms", description: "The learner can recognise the slur, staccato dot and accent" },
  { id: "terms.signs.repeats-and-pauses", strand: "terms", description: "The learner can recognise repeat marks, the pause, octave signs and metronome marks" },
  { id: "score-reading.passage.find-features", strand: "score-reading", description: "The learner can find a named sign or note in a short passage" },
  { id: "rhythm.time.minim-beat", strand: "rhythm", description: "The learner can read and count bars in 2/2, 3/2 and 4/2" },
  { id: "rhythm.time.quaver-beat", strand: "rhythm", description: "The learner can read and count bars in 3/8" },
  { id: "rhythm.time.symbols", strand: "rhythm", description: "The learner can read C as 4/4 and ¢ as 2/2" },
  { id: "rhythm.time.rewrite-values", strand: "rhythm", description: "The learner can rewrite a rhythm in notes of half or twice the value, with the matching time signature" },
  { id: "rhythm.time.compound", strand: "rhythm", description: "The learner can read 6/8, 9/8 and 12/8: how many dotted beats, and what fills them" },
  { id: "rhythm.time.classify", strand: "rhythm", description: "The learner can name a time signature as simple or compound, and duple, triple or quadruple" },
  { id: "rhythm.note-values.breve", strand: "rhythm", description: "The learner can recognise the breve and the breve rest" },
  { id: "rhythm.note-values.triplet", strand: "rhythm", description: "The learner can read triplets and say how long a triplet group lasts" },
  { id: "rhythm.note-values.demisemiquaver", strand: "rhythm", description: "The learner can recognise demisemiquavers and their rest and exchange them for longer values" },
  { id: "rhythm.grouping.minim-and-quaver-beats", strand: "rhythm", description: "The learner can beam notes and write rests correctly in 2/2, 3/2, 4/2 and 3/8" },
  { id: "rhythm.grouping.compound", strand: "rhythm", description: "The learner can beam notes and write rests correctly in compound time" },
  { id: "rhythm.perform.minim-beat", strand: "rhythm", description: "The learner can tap rhythms against a minim pulse" },
  { id: "rhythm.perform.triplet", strand: "rhythm", description: "The learner can tap rhythms that include triplets" },
  { id: "rhythm.perform.compound", strand: "rhythm", description: "The learner can tap rhythms in compound time" },
  { id: "pitch.treble.two-ledger", strand: "pitch", description: "The learner can read and write notes up to two ledger lines above and below the treble stave" },
  { id: "pitch.bass.two-ledger", strand: "pitch", description: "The learner can read and write notes up to two ledger lines above and below the bass stave" },
  { id: "pitch.treble.many-ledger", strand: "pitch", description: "The learner can read notes more than two ledger lines from the treble stave" },
  { id: "pitch.bass.many-ledger", strand: "pitch", description: "The learner can read notes more than two ledger lines from the bass stave" },
  { id: "pitch.clefs.choose", strand: "pitch", description: "The learner can choose the clef that makes a written note a named pitch" },
  { id: "pitch.clefs.compare", strand: "pitch", description: "The learner can say which of two notes in different clefs sounds higher" },
  { id: "pitch.transpose.octave", strand: "pitch", description: "The learner can rewrite a melody an octave lower in bass clef or an octave higher in treble clef" },
  { id: "scales-keys.major.a", strand: "scales-keys", description: "The learner can write and play the scale of A major" },
  { id: "scales-keys.major.b-flat", strand: "scales-keys", description: "The learner can write and play the scale of B♭ major" },
  { id: "scales-keys.major.e-flat", strand: "scales-keys", description: "The learner can write and play the scale of E♭ major" },
  { id: "scales-keys.major.e", strand: "scales-keys", description: "The learner can write and play the scale of E major" },
  { id: "scales-keys.major.a-flat", strand: "scales-keys", description: "The learner can write and play the scale of A♭ major" },
  { id: "scales-keys.minor.relative", strand: "scales-keys", description: "The learner can find the relative minor of a major key, and the relative major of a minor key" },
  { id: "scales-keys.minor.natural", strand: "scales-keys", description: "The learner can write, play and recognise natural minor scales" },
  { id: "scales-keys.minor.harmonic", strand: "scales-keys", description: "The learner can write, play and recognise harmonic minor scales" },
  { id: "scales-keys.minor.melodic", strand: "scales-keys", description: "The learner can write, play and recognise melodic minor scales, up and down" },
  { id: "scales-keys.signature.read-minor", strand: "scales-keys", description: "The learner can name the minor key that a key signature belongs to" },
  { id: "scales-keys.key.identify", strand: "scales-keys", description: "The learner can say which key a melody is in, major or relative minor" },
  { id: "scales-keys.accidentals.needed", strand: "scales-keys", description: "The learner can find the notes that need an accidental when there is no key signature" },
  { id: "scales-keys.degrees.minor", strand: "scales-keys", description: "The learner can number the degrees of a minor scale, including the raised 7th" },
  { id: "intervals.quality.perfect", strand: "intervals", description: "The learner can recognise perfect 4ths, 5ths and octaves above the tonic" },
  { id: "intervals.quality.major-minor", strand: "intervals", description: "The learner can tell major from minor 2nds, 3rds, 6ths and 7ths above the tonic" },
  { id: "intervals.quality.write", strand: "intervals", description: "The learner can write the note a named interval above the tonic" },
  { id: "intervals.quality.hear", strand: "intervals", description: "The learner can hear the difference between major and minor, and recognise perfect intervals" },
  { id: "harmony.tonic-triad.minor", strand: "harmony", description: "The learner can build and recognise the tonic triad of a minor key" },
  { id: "terms.words.modifiers", strand: "terms", description: "The learner can give the meaning of the small words that change other terms (*più, meno, con, senza, sempre, subito*)" },
  { id: "terms.signs.octave", strand: "terms", description: "The learner can read the 8va sign" },
  { id: "terms.signs.bars-and-endings", strand: "terms", description: "The learner can read volta brackets and multi-bar rests" },
  { id: "score-reading.passage.key-and-shape", strand: "score-reading", description: "The learner can answer questions about a melody's key, degrees, bars and range" },
] as const satisfies readonly SkillInfo[];

export type SkillId = (typeof SKILLS)[number]['id'];

const BY_ID: ReadonlyMap<string, SkillInfo> = new Map(SKILLS.map((s) => [s.id, s]));

export function skillInfo(id: string): SkillInfo | undefined {
  return BY_ID.get(id);
}

const titleCase = (words: string): string =>
  words
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

/**
 * A short label for a skill id. Listed skills have a written label in
 * `skill-labels.ts`; any other well-formed id falls back to its topic and detail,
 * such as "Note Values: Crotchet Minim", so a new skill never shows as blank.
 */
export function skillLabel(id: string): string {
  const written = SKILL_LABELS[id];
  if (written) return written;
  const [, ...rest] = id.split('.');
  if (rest.length === 0) return titleCase(id);
  const [topic, ...detail] = rest;
  return detail.length === 0 ? titleCase(topic!) : `${titleCase(topic!)}: ${titleCase(detail.join('-'))}`;
}
