import { loadGlossary } from '@/content/load';
import { PlaceNotesQuestionsHarness } from './harness';

/**
 * Test harness (dev routes only): one authored place-notes question for each of its five tasks (complete a scale,
 * add the missing note of a triad, write an interval, the same pitch in the other clef, transpose by an octave),
 * each played by the lesson player's own question stage. /dev/question-place-notes
 */
export default function DevQuestionPlaceNotesPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <PlaceNotesQuestionsHarness glossary={loadGlossary('1')} />
    </main>
  );
}
