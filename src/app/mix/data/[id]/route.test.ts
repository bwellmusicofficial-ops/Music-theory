import { describe, expect, it } from 'vitest';
import { listLessons } from '@/content/load';
import { GET, generateStaticParams } from './route';

describe('mix data route', () => {
  it('has a file for every reviewed lesson and none for a draft', async () => {
    const params = generateStaticParams();
    expect(params.length).toBe(listLessons().filter((l) => l.status === 'reviewed').length);
    const draft = listLessons().find((l) => l.status === 'draft')!;
    expect(params.some((p) => p.id === draft.id)).toBe(false);
    expect((await GET(new Request('http://x'), { params: Promise.resolve({ id: draft.id }) })).status).toBe(404);
    expect((await GET(new Request('http://x'), { params: Promise.resolve({ id: 'nope' }) })).status).toBe(404);
  });

  it('serves only the two question pools of a reviewed lesson', async () => {
    const lesson = listLessons().find((l) => l.status === 'reviewed')!;
    const res = await GET(new Request('http://x'), { params: Promise.resolve({ id: lesson.id }) });
    const body = await res.json();
    expect(body.id).toBe(lesson.id);
    expect(Object.keys(body.steps).sort()).toEqual(['challenge', 'practice']);
    expect(body.steps.practice).toEqual(JSON.parse(JSON.stringify(lesson.steps.practice)));
  });
});
