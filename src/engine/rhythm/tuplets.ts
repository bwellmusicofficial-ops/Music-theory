import type { Bar, Duration, Fraction, NoteValue, TupletGroup } from '../types';
import { NOTE_VALUES, durationLength, validateDuration } from './duration';
import { ZERO, add, div, eq, frac, lt, mul } from './fraction';

/** Plain (undotted) lengths a tuplet can be counted in, longest first: breve 2 down to demisemiquaver 1/32. */
const UNITS: { value: NoteValue; length: Fraction }[] = NOTE_VALUES.map((value) => ({
  value,
  length: durationLength({ value, dots: 0 }),
}));

/** Written length: the duration with its tuplet ratio taken off. */
function writtenLength(d: Duration): Fraction {
  return durationLength({ value: d.value, dots: d.dots });
}

/**
 * The plain value `u` with written length = actual x u, if there is one and it
 * is no shorter than the shortest note value written in the group. (Without
 * that, one duplet quaver would already be "2 semiquavers".)
 */
function unitFor(written: Fraction, actual: number, shortest: Fraction): NoteValue | undefined {
  const u = div(written, frac(actual));
  if (lt(u, shortest)) return undefined;
  return UNITS.find((x) => eq(x.length, u))?.value;
}

/**
 * Tuplet groups by length (api.ts `RhythmEngine.tupletGroups`). A run of events
 * with the same ratio closes as soon as its written length is `actual` times a
 * plain note value no shorter than its shortest note; the shortest completion
 * wins, so six triplet quavers are two groups, and a triplet crotchet then
 * quaver is one. Grouping never changes timing (every tuplet event's length
 * is its own); it only decides where brackets are drawn. A subdivided group
 * (a triplet quaver split into two semiquavers: q x x q) closes early, as
 * two groups; no Grade 2 or 3 rhythm needs that (owner ruling 15).
 */
export function tupletGroups(bar: Bar): TupletGroup[] {
  const groups: TupletGroup[] = [];
  let open: { from: number; actual: number; normal: number; written: Fraction; real: Fraction; shortest: Fraction } | null = null;

  const closeIncomplete = (to: number) => {
    if (open) groups.push({ from: open.from, to, actual: open.actual, normal: open.normal, length: open.real, complete: false });
    open = null;
  };

  bar.events.forEach((ev, i) => {
    validateDuration(ev.duration);
    const t = ev.duration.tuplet;
    if (!t) {
      closeIncomplete(i - 1);
      return;
    }
    if (open && (open.actual !== t.actual || open.normal !== t.normal)) closeIncomplete(i - 1);
    const base = durationLength({ value: ev.duration.value, dots: 0 });
    if (!open) open = { from: i, actual: t.actual, normal: t.normal, written: ZERO, real: ZERO, shortest: base };
    open.written = add(open.written, writtenLength(ev.duration));
    open.real = add(open.real, durationLength(ev.duration));
    if (lt(base, open.shortest)) open.shortest = base;
    const unit = unitFor(open.written, open.actual, open.shortest);
    if (unit !== undefined) {
      const unitLength = durationLength({ value: unit, dots: 0 });
      groups.push({
        from: open.from,
        to: i,
        actual: open.actual,
        normal: open.normal,
        unit,
        length: mul(unitLength, frac(open.normal)),
        complete: true,
      });
      open = null;
    }
  });
  closeIncomplete(bar.events.length - 1);
  return groups;
}
