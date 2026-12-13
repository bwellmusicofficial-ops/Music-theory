/**
 * The real vertical extent of a drawn curve (slur or tie), read from its SVG path, so the layout can
 * reserve room for the ink VexFlow actually drew instead of an estimate of where it would go.
 * Handles the absolute M, L, Q, C and Z commands VexFlow writes for curves.
 */
export interface InkRange {
  top: number;
  bottom: number;
}

const STEPS = 24;

export function pathInk(d: string): InkRange | null {
  let top = Infinity;
  let bottom = -Infinity;
  const see = (y: number) => {
    if (!Number.isFinite(y)) return;
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  };
  let cx = 0;
  let cy = 0;
  for (const m of d.matchAll(/([MLQCZ])([^MLQCZ]*)/gi)) {
    const cmd = m[1].toUpperCase();
    const n = (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
    if (cmd === 'M' || cmd === 'L') {
      for (let i = 0; i + 1 < n.length; i += 2) {
        cx = n[i];
        cy = n[i + 1];
        see(cy);
      }
    } else if (cmd === 'Q') {
      for (let i = 0; i + 3 < n.length; i += 4) {
        const [y1, y2] = [n[i + 1], n[i + 3]];
        for (let k = 0; k <= STEPS; k++) {
          const t = k / STEPS;
          const u = 1 - t;
          see(u * u * cy + 2 * u * t * y1 + t * t * y2);
        }
        cx = n[i + 2];
        cy = y2;
      }
    } else if (cmd === 'C') {
      for (let i = 0; i + 5 < n.length; i += 6) {
        const [y1, y2, y3] = [n[i + 1], n[i + 3], n[i + 5]];
        for (let k = 0; k <= STEPS; k++) {
          const t = k / STEPS;
          const u = 1 - t;
          see(u * u * u * cy + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3);
        }
        cx = n[i + 4];
        cy = y3;
      }
    }
  }
  void cx;
  return Number.isFinite(top) ? { top, bottom } : null;
}

/** Ink extent of every path inside a curve's group; null when it drew nothing. */
export function curveInk(group: Element | null | undefined): InkRange | null {
  if (!group) return null;
  let top = Infinity;
  let bottom = -Infinity;
  group.querySelectorAll('path').forEach((p) => {
    const r = pathInk(p.getAttribute('d') ?? '');
    if (!r) return;
    top = Math.min(top, r.top);
    bottom = Math.max(bottom, r.bottom);
  });
  return Number.isFinite(top) ? { top, bottom } : null;
}

/** Slack for the edge of the fill. */
export const CURVE_INK_SLACK = 1;
