import type { Metadata } from 'next';
import { PlacementRunner } from '@/placement/runner';

export const metadata: Metadata = { title: 'Find your level' };

export default function PlacementPage() {
  return <PlacementRunner />;
}
