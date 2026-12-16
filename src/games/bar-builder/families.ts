/**
 * Bar Builder: the families of time signature, and the note and rest tiles offered in each.
 *
 * Data only. Which tiles a bar offers depends on the family, the time signature and the level (1 to 4): a
 * tile marked `from: 3` appears at level 3 and above. Nothing here decides whether a bar is right; the
 * rhythm engine does that (see `challenge.ts` and `engine.ts`).
 *
 * Owner rulings used (docs/grades-2-3-plan.md, 7 Dec 2026): no breve tile (ruling 2: shown, never tapped);
 * triplets are quaver triplets only (15) and only over a crotchet beat; 4/8 never appears (14).
 */
import type { Duration, NoteValue, TimeSignature } from '@/engine/types';

export type FamilyId = 'crotchet' | 'minim-quaver' | 'triplets' | 'compound';

export const FAMILY_IDS: readonly FamilyId[] = ['crotchet', 'minim-quaver', 'triplets', 'compound'];
export const DEFAULT_FAMILY: FamilyId = 'crotchet';
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 4;

export interface TileSpec {
  value: NoteValue;
  dots?: 1;
  /** A quaver triplet: three in the time of two. Only ever the quaver. */
  triplet?: true;
  /** First level at which the tile is offered. */
  from: number;
}

export interface Scene {
  time: TimeSignature;
  /** First level at which this time signature is used. */
  from: number;
  notes: readonly TileSpec[];
  rests: readonly TileSpec[];
}

export interface Family {
  id: FamilyId;
  label: string;
  /** One line under the label on the start screen. */
  hint: string;
  /** The time signatures, for the start screen. */
  timesText: string;
  scenes: readonly Scene[];
}

const t = (beats: number, beatUnit: TimeSignature['beatUnit']): TimeSignature => ({ beats, beatUnit });
const n = (value: NoteValue, from: number, extra: { dots?: 1; triplet?: true } = {}): TileSpec => ({ value, from, ...extra });

const TRIPLET = { triplet: true } as const;
const DOT = { dots: 1 } as const;

export const FAMILIES: readonly Family[] = [
  {
    id: 'crotchet',
    label: 'Crotchet beats',
    hint: '2/4, 3/4 and 4/4',
    timesText: '2/4, 3/4, 4/4',
    scenes: [
      {
        time: t(2, 4),
        from: 1,
        notes: [n('minim', 1), n('crotchet', 1), n('quaver', 2), n('crotchet', 3, DOT), n('semiquaver', 4)],
        rests: [n('crotchet', 1), n('minim', 2), n('quaver', 3)],
      },
      {
        time: t(3, 4),
        from: 1,
        notes: [n('minim', 1), n('crotchet', 1), n('minim', 2, DOT), n('quaver', 2), n('crotchet', 3, DOT), n('semiquaver', 4)],
        rests: [n('crotchet', 1), n('minim', 2), n('quaver', 3)],
      },
      {
        time: t(4, 4),
        from: 2,
        notes: [n('minim', 1), n('crotchet', 1), n('semibreve', 2), n('minim', 2, DOT), n('quaver', 2), n('crotchet', 3, DOT), n('semiquaver', 4)],
        rests: [n('crotchet', 1), n('minim', 2), n('quaver', 3)],
      },
    ],
  },
  {
    id: 'minim-quaver',
    label: 'Minim and quaver beats',
    hint: '2/2, 3/2, 4/2 and 3/8',
    timesText: '2/2, 3/2, 4/2, 3/8',
    scenes: [
      {
        time: t(2, 2),
        from: 1,
        notes: [n('minim', 1), n('crotchet', 1), n('semibreve', 2), n('quaver', 3), n('minim', 3, DOT)],
        rests: [n('minim', 1), n('crotchet', 2)],
      },
      {
        time: t(3, 2),
        from: 2,
        notes: [n('minim', 1), n('crotchet', 1), n('semibreve', 2), n('quaver', 3), n('minim', 3, DOT)],
        rests: [n('minim', 1), n('crotchet', 2)],
      },
      {
        time: t(3, 8),
        from: 2,
        notes: [n('crotchet', 1), n('quaver', 1), n('crotchet', 3, DOT), n('semiquaver', 4)],
        rests: [n('quaver', 1), n('crotchet', 3)],
      },
      {
        time: t(4, 2),
        from: 3,
        notes: [n('minim', 1), n('crotchet', 1), n('semibreve', 2), n('minim', 3, DOT), n('quaver', 3)],
        rests: [n('minim', 1), n('crotchet', 3)],
      },
    ],
  },
  {
    id: 'triplets',
    label: 'Triplets',
    hint: 'Quaver triplets in 2/4, 3/4 and 4/4',
    timesText: '2/4, 3/4, 4/4',
    scenes: [
      {
        time: t(2, 4),
        from: 1,
        notes: [n('quaver', 1, TRIPLET), n('crotchet', 1), n('minim', 1), n('quaver', 2)],
        rests: [n('crotchet', 2), n('quaver', 3, TRIPLET)],
      },
      {
        time: t(3, 4),
        from: 1,
        notes: [n('quaver', 1, TRIPLET), n('crotchet', 1), n('minim', 1), n('quaver', 2)],
        rests: [n('crotchet', 2), n('quaver', 3, TRIPLET)],
      },
      {
        time: t(4, 4),
        from: 2,
        notes: [n('quaver', 1, TRIPLET), n('crotchet', 1), n('minim', 1), n('quaver', 2)],
        rests: [n('crotchet', 2), n('quaver', 3, TRIPLET)],
      },
    ],
  },
  {
    id: 'compound',
    label: 'Compound time',
    hint: '6/8, 9/8 and 12/8',
    timesText: '6/8, 9/8, 12/8',
    scenes: [
      {
        time: t(6, 8),
        from: 1,
        notes: [n('crotchet', 1, DOT), n('crotchet', 1), n('quaver', 1), n('semiquaver', 3), n('quaver', 3, DOT)],
        rests: [n('crotchet', 1, DOT), n('quaver', 1), n('crotchet', 2)],
      },
      {
        time: t(9, 8),
        from: 2,
        notes: [n('crotchet', 1, DOT), n('crotchet', 1), n('quaver', 1), n('semiquaver', 3), n('quaver', 3, DOT)],
        rests: [n('crotchet', 1, DOT), n('quaver', 1), n('crotchet', 2)],
      },
      {
        time: t(12, 8),
        from: 3,
        notes: [n('crotchet', 1, DOT), n('crotchet', 1), n('quaver', 1), n('semiquaver', 3), n('quaver', 3, DOT)],
        rests: [n('crotchet', 1, DOT), n('quaver', 1), n('crotchet', 2)],
      },
    ],
  },
];

export function familyOf(id: FamilyId): Family {
  return FAMILIES.find((f) => f.id === id) ?? (FAMILIES[0] as Family);
}

export function durationOf(spec: Pick<TileSpec, 'value' | 'dots' | 'triplet'>): Duration {
  return {
    value: spec.value,
    dots: spec.dots ?? 0,
    ...(spec.triplet ? { tuplet: { actual: 3, normal: 2 } } : {}),
  };
}

export function scenesAt(family: Family, level: number): Scene[] {
  return family.scenes.filter((s) => s.from <= level);
}
