import { PlaceNotesHarness } from '../stave-grades-2-3/place-notes-view';

/**
 * Test harness (dev routes only): the stave's place-notes edit mode in each state (empty blanks, written, a chord head,
 * marked, positions speech with a source stave). /dev/stave-place-notes
 */
export default function DevStavePlaceNotesPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <PlaceNotesHarness />
    </main>
  );
}
