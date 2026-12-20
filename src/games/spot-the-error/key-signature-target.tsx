'use client';

import { useEffect, useState, type RefObject } from 'react';
import { getStaveLayout } from '@/components/stave/layout-registry';

export interface KeySignatureTargetProps {
  /** The element that holds the stave (it must be `position: relative`). */
  holder: RefObject<HTMLElement | null>;
  label: string;
  mark?: 'wrong' | 'correct';
  disabled: boolean;
  onTap: () => void;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * A button laid over the clef and key signature at the start of the stave, so the key signature can be tapped like
 * a bar or a note (the stave itself only makes notes and rests tappable). It follows the stave's own layout model,
 * and measures again whenever the stave redraws or the page resizes.
 */
export function KeySignatureTarget({ holder, label, mark, disabled, onTap }: KeySignatureTargetProps) {
  const [box, setBox] = useState<Box | null>(null);

  // An effect, not a layout effect: the holder's ref is attached after its children's layout effects have run.
  useEffect(() => {
    const host = holder.current;
    if (!host) return;
    let raf = 0;
    let tries = 0;
    let observed: Element | null = null;
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure());
    function measure() {
      const canvas = host!.querySelector('.mtn-stave__canvas');
      const model = canvas ? getStaveLayout(canvas) : undefined;
      if (canvas && ro && observed !== canvas) {
        if (observed) ro.unobserve(observed);
        ro.observe(canvas);
        observed = canvas;
      }
      if (!canvas || !model) {
        // The stave draws after VexFlow loads: look again for up to fifteen seconds.
        if (tries++ < 900) raf = requestAnimationFrame(measure);
        return;
      }
      const a = canvas.getBoundingClientRect();
      const b = host!.getBoundingClientRect();
      const system = model.systems[0];
      const first = model.bars[0];
      if (!system || !first) return;
      const next: Box = {
        left: a.left - b.left,
        top: a.top - b.top + system.top * model.scale,
        width: Math.max(44, first.noteStartX * model.scale),
        height: Math.max(44, system.height * model.scale),
      };
      setBox((prev) => (prev && prev.left === next.left && prev.top === next.top && prev.width === next.width && prev.height === next.height ? prev : next));
    }
    measure();
    ro?.observe(host);
    window.addEventListener('resize', measure);
    // A redraw replaces the model without resizing the box: look again after each frame the host changes.
    const mo = new MutationObserver(() => measure());
    mo.observe(host, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [holder]);

  if (!box) return null;
  return (
    <button
      type="button"
      className="se-keysig"
      data-testid="se-keysig"
      data-mark={mark}
      aria-label={label}
      disabled={disabled}
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      onClick={onTap}
    />
  );
}
