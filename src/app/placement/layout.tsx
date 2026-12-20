import type { ReactNode } from 'react';

/** No site header here: the test draws its own (stop button, progress), like a lesson and the mix. */
export default function PlacementLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      {children}
    </main>
  );
}
