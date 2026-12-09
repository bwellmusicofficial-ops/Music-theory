import { loadGlossary } from '@/content/load';
import { Harness } from './harness';

/**
 * Test harness (dev routes only): tap-rhythm with quaver triplets and with 6/8, and note-on-stave identify
 * on the third ledger line, each played by the lesson player's own question stage. /dev/tap-rhythm-grades-2-3?item=<id>
 * (one question per page: two rhythm pads on one page share a landmark name).
 */
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DevTapRhythmGrades23Page({ searchParams }: Props) {
  const item = (await searchParams).item;
  return (
    <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <Harness glossary={loadGlossary('1')} only={Array.isArray(item) ? item[0] : item} />
    </main>
  );
}
