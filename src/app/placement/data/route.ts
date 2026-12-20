import { listLessons, loadGlossary } from '@/content/load';
import { slimForPlacement } from '@/placement/data';

/**
 * One static file for the placement test: every reviewed lesson cut down to its details and challenge pool (drafts
 * are never used), and the glossary. Made at build time.
 */
export const dynamic = 'force-static';

export function GET() {
  const lessons = listLessons().filter((l) => l.status === 'reviewed').map(slimForPlacement);
  return Response.json({ lessons, glossary: loadGlossary('3') });
}
