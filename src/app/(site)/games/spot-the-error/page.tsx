import type { Metadata } from 'next';
import { SpotTheErrorRunner } from './runner';

export const metadata: Metadata = { title: 'Spot the Error' };

export default function SpotTheErrorPage() {
  return <SpotTheErrorRunner />;
}
