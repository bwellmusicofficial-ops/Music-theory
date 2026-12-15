import { getLesson, listLessons } from '@/content/load';
import { slimForMix } from '@/mix/slim';

/**
 * One static file per reviewed lesson: its practice and challenge questions, which is all the Daily Mix reads
 * (`slimForMix`). Drafts have no file, so they can never feed a mix. Made at build time.
 */
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return listLessons()
    .filter((l) => l.status === 'reviewed')
    .map((l) => ({ id: l.id }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const lesson = getLesson((await params).id);
  if (!lesson || lesson.status !== 'reviewed') return new Response('Not found', { status: 404 });
  return Response.json(slimForMix(lesson));
}
