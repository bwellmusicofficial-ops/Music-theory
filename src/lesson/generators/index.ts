import type { GeneratorRegistry } from '@/lesson/contracts';
import { accidentalLasts } from './accidental-lasts';
import { chooseClef } from './choose-clef';
import { chooseNoteValue } from './choose-note-value';
import { completeTheBar } from './complete-the-bar';
import { contrastByEar } from './contrast-by-ear';
import { countBeats } from './count-beats';
import { intervalByNumber } from './interval-by-number';
import { fixBeaming } from './fix-beaming';
import { intervalPlace } from './interval-place';
import { intervalQuality } from './interval-quality';
import { intervalWrite } from './interval-write';
import { keyFacts } from './key-facts';
import { keyboardFind } from './keyboard-find';
import { majorOrMinorByEar } from './major-or-minor-by-ear';
import { matchNoteValues } from './match-note-values';
import { nameNoteOnStave } from './name-note-on-stave';
import { needsAccidental } from './needs-accidental';
import { octaveTranspose } from './octave-transpose';
import { orderNoteValues } from './order-note-values';
import { placeBarLines } from './place-bar-lines';
import { playScaleOrTriad } from './play-scale-or-triad';
import { playWrittenNote } from './play-written-note';
import { rewriteValues } from './rewrite-values';
import { scaleComplete } from './scale-complete';
import { sameNoteOtherClef } from './same-note-other-clef';
import { spotScaleNote } from './spot-scale-note';
import { spotTheBar } from './spot-the-bar';
import { termMeaning } from './term-meaning';
import { tapNoteValues } from './tap-note-values';
import { tapRestsAndTies } from './tap-rests-and-ties';
import { triadComplete } from './triad-complete';
import { toneOrSemitone } from './tone-or-semitone';
import { writeKeySignature } from './write-key-signature';

/** Every question generator, keyed by the id used in lesson files. */
export const generators: GeneratorRegistry = {
  [accidentalLasts.id]: accidentalLasts,
  [chooseClef.id]: chooseClef,
  [chooseNoteValue.id]: chooseNoteValue,
  [completeTheBar.id]: completeTheBar,
  [contrastByEar.id]: contrastByEar,
  [countBeats.id]: countBeats,
  [fixBeaming.id]: fixBeaming,
  [intervalByNumber.id]: intervalByNumber,
  [intervalPlace.id]: intervalPlace,
  [intervalQuality.id]: intervalQuality,
  [intervalWrite.id]: intervalWrite,
  [keyFacts.id]: keyFacts,
  [keyboardFind.id]: keyboardFind,
  [majorOrMinorByEar.id]: majorOrMinorByEar,
  [matchNoteValues.id]: matchNoteValues,
  [nameNoteOnStave.id]: nameNoteOnStave,
  [needsAccidental.id]: needsAccidental,
  [octaveTranspose.id]: octaveTranspose,
  [orderNoteValues.id]: orderNoteValues,
  [placeBarLines.id]: placeBarLines,
  [playScaleOrTriad.id]: playScaleOrTriad,
  [playWrittenNote.id]: playWrittenNote,
  [rewriteValues.id]: rewriteValues,
  [scaleComplete.id]: scaleComplete,
  [sameNoteOtherClef.id]: sameNoteOtherClef,
  [spotScaleNote.id]: spotScaleNote,
  [spotTheBar.id]: spotTheBar,
  [tapNoteValues.id]: tapNoteValues,
  [termMeaning.id]: termMeaning,
  [tapRestsAndTies.id]: tapRestsAndTies,
  [triadComplete.id]: triadComplete,
  [toneOrSemitone.id]: toneOrSemitone,
  [writeKeySignature.id]: writeKeySignature,
};
