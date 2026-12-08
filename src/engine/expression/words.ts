export type WordKind =
  | 'cresc'
  | 'dim'
  | 'rit'
  | 'rall'
  | 'accel'
  | 'allargando'
  | 'riten'
  | 'piu-mosso'
  | 'meno-mosso';

const TABLE: Record<string, WordKind> = {
  'cresc.': 'cresc',
  cresc: 'cresc',
  crescendo: 'cresc',
  'dim.': 'dim',
  dim: 'dim',
  diminuendo: 'dim',
  'decresc.': 'dim',
  decresc: 'dim',
  decrescendo: 'dim',
  'rit.': 'rit',
  rit: 'rit',
  ritardando: 'rit',
  // Owner question 5 (docs/grades-2-3-platform.md 7): "rit." stays ritardando (gradual); only the
  // spellings below are the sudden ritenuto. To make "rit." sudden, move 'rit.' and 'rit' to 'riten'.
  'riten.': 'riten',
  riten: 'riten',
  ritenuto: 'riten',
  'allarg.': 'allargando',
  allarg: 'allargando',
  allargando: 'allargando',
  'più mosso': 'piu-mosso',
  'piu mosso': 'piu-mosso',
  'meno mosso': 'meno-mosso',
  'rall.': 'rall',
  rall: 'rall',
  rallentando: 'rall',
  'accel.': 'accel',
  accel: 'accel',
  accelerando: 'accel',
};

/** What a `words` text does to the sound, or null when it is only decoration. Case and outer spaces are ignored. */
export function wordKind(text: string): WordKind | null {
  return TABLE[text.trim().replace(/\s+/g, ' ').toLowerCase()] ?? null;
}
