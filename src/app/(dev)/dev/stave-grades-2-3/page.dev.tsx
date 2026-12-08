import { StaveGrades23Gallery } from './gallery-view';

/**
 * Test harness (dev routes only): the stave signs added for Grades 2 and 3 (tuplets, C and cut C, new articulations,
 * fp/sf/sfz, tempo words, 8va, first- and second-time bars, multi-bar rests, breve) and the place-notes edit mode.
 * /dev/stave-grades-2-3
 */
export default function DevStaveGrades23Page() {
  return (
    <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <StaveGrades23Gallery />
    </main>
  );
}
