import type { Metadata } from 'next';
import { BarBuilderRunner } from './runner';

export const metadata: Metadata = { title: 'Bar Builder' };

export default function BarBuilderPage() {
  return <BarBuilderRunner />;
}
