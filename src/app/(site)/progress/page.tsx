import type { Metadata } from 'next';
import { ProgressPage } from '@/components/site/home/progress-page';
import { listLessons } from '@/content/load';
import { toLessonMeta } from '@/progress-view';

export const metadata: Metadata = { title: 'Your progress' };

export default function ProgressRoute() {
  return <ProgressPage lessons={listLessons().map(toLessonMeta)} />;
}
