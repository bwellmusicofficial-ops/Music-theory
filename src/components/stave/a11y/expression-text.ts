/**
 * Words for expression marks in the passage description (docs/expression.md section 4,
 * Accessibility). Italian terms are wrapped in language markers so the component can give
 * them lang="it"; `plain` removes the markers again.
 */
import { semiStaccato } from '@/engine/expression/semi-staccato';
import type { Articulation, BarMarker, DynamicAccent, DynamicLevel, Duration, EventRef, NoteValue, Passage, Terminology } from '@/engine/types';
import type { Engines } from '../types';
import { strings } from './strings';

const START = '';
const SEP = '';
const END = '';

/** Marks `text` as being in `lang`. */
export const inLang = (lang: string, text: string) => `${START}${lang}${SEP}${text}${END}`;
const italian = (text: string) => inLang('it', text);

export interface TextSegment {
  text: string;
  lang?: string;
}

/** Splits a marked-up description into plain and foreign-language pieces. */
export function toSegments(marked: string): TextSegment[] {
  const out: TextSegment[] = [];
  let rest = marked;
  while (rest.length > 0) {
    const s = rest.indexOf(START);
    if (s < 0) {
      out.push({ text: rest });
      break;
    }
    if (s > 0) out.push({ text: rest.slice(0, s) });
    const sep = rest.indexOf(SEP, s);
    const end = rest.indexOf(END, sep);
    out.push({ text: rest.slice(sep + 1, end), lang: rest.slice(s + 1, sep) });
    rest = rest.slice(end + 1);
  }
  return out;
}

export const plain = (marked: string) => marked.replace(new RegExp(`${START}[^${SEP}]*${SEP}`, 'g'), '').replaceAll(END, '');

const DYNAMIC_WORDS: Record<DynamicLevel, string> = {
  pp: 'pianissimo',
  p: 'piano',
  mp: 'mezzo piano',
  mf: 'mezzo forte',
  f: 'forte',
  ff: 'fortissimo',
};

const ACCENT_WORDS: Record<DynamicAccent, string> = { fp: 'fortepiano', sf: 'sforzando', sfz: 'sforzando' };

/** What a screen reader says for each articulation sign (the strong accent is the marcato sign, ^). */
const ARTICULATION_WORDS: Record<Articulation, string> = {
  staccato: 'staccato',
  accent: 'accent',
  tenuto: 'tenuto',
  staccatissimo: 'staccatissimo',
  marcato: 'strong accent',
};

/** Which notes are semi-staccato, worked out once per passage (the engine owns the definition). */
const semiCache = new WeakMap<Passage, boolean[][]>();
function isSemiStaccato(passage: Passage, bar: number, event: number): boolean {
  let m = semiCache.get(passage);
  if (!m) {
    try {
      m = semiStaccato(passage);
    } catch {
      m = passage.bars.map((b) => b.events.map(() => false));
    }
    semiCache.set(passage, m);
  }
  return m[bar]?.[event] === true;
}

const MARKER_TEXT: Record<BarMarker, { sign: string; then: string }> = {
  segno: { sign: 'segno', then: ' sign' },
  fine: { sign: 'Fine', then: '' },
  dc: { sign: 'D.C.', then: ': go back to the beginning' },
  'dc-al-fine': { sign: 'D.C. al Fine', then: ': go back to the beginning and stop at Fine' },
  ds: { sign: 'D.S.', then: ': go back to the segno' },
  'ds-al-fine': { sign: 'D.S. al Fine', then: ': go back to the segno and stop at Fine' },
};

const GRADUAL_WORDS: Record<'accel' | 'rit' | 'rall' | 'allargando', [string, string]> = {
  accel: ['getting faster', 'accelerando'],
  rit: ['getting slower', 'ritardando'],
  rall: ['getting slower', 'rallentando'],
  allargando: ['broadening', 'allargando'],
};
const SUDDEN_WORDS: Record<'riten' | 'piu-mosso' | 'meno-mosso', [string, string]> = {
  riten: ['suddenly slower', 'ritenuto'],
  'piu-mosso': ['faster', 'più mosso'],
  'meno-mosso': ['slower', 'meno mosso'],
};

const key = (r: EventRef) => `${r.bar}:${r.event}`;

/** "note 3" inside the bar of `from`, "bar 2, note 1" elsewhere. */
function placeText(passage: Passage, ref: EventRef, from: EventRef, t: Terminology): string {
  const noun = strings(t).bar.toLowerCase();
  return ref.bar === from.bar ? `note ${ref.event + 1}` : `${noun} ${ref.bar + 1}, note ${ref.event + 1}`;
}

/** The marks that belong to one event, each introduced by a comma: ", staccato, mezzo forte, slurred from note 1 to note 4". */
export function eventMarkText(passage: Passage, bar: number, event: number, t: Terminology): string {
  const ev = passage.bars[bar].events[event];
  const at = { bar, event };
  const x = passage.expression;
  const parts: string[] = [];
  if (ev.kind === 'note') {
    const semi = isSemiStaccato(passage, bar, event);
    for (const a of ev.articulations ?? []) parts.push(a === 'staccato' && semi ? 'semi-staccato' : ARTICULATION_WORDS[a]);
  }
  if (ev.fermata) parts.push('pause');
  for (const d of x?.dynamics ?? []) if (key(d.at) === key(at)) parts.push(italian(DYNAMIC_WORDS[d.level]));
  for (const d of x?.dynamicAccents ?? []) if (key(d.at) === key(at)) parts.push(italian(ACCENT_WORDS[d.kind]));
  for (const w of x?.words ?? []) if (key(w.at) === key(at)) parts.push(`marked ${inLang(w.lang ?? 'it', w.text)}`);
  for (const h of x?.hairpins ?? []) {
    if (key(h.from) === key(at)) parts.push(`getting ${h.kind === 'cresc' ? 'louder' : 'quieter'} from ${placeText(passage, h.from, at, t)} to ${placeText(passage, h.to, at, t)}`);
  }
  for (const s of x?.slurs ?? []) {
    if (key(s.from) === key(at)) parts.push(`slurred from ${placeText(passage, s.from, at, t)} to ${placeText(passage, s.to, at, t)}`);
  }
  for (const c of x?.tempoChanges ?? []) {
    if (c.kind === 'a-tempo') {
      if (key(c.at) === key(at)) parts.push(`back to the original speed (${italian('a tempo')})`);
    } else if ('from' in c) {
      if (key(c.from) === key(at)) parts.push(`${GRADUAL_WORDS[c.kind][0]} (${italian(GRADUAL_WORDS[c.kind][1])}) from ${placeText(passage, c.from, at, t)} to ${placeText(passage, c.to, at, t)}`);
    } else if (key(c.at) === key(at)) {
      parts.push(`${SUDDEN_WORDS[c.kind][0]} (${italian(SUDDEN_WORDS[c.kind][1])})`);
    }
  }
  for (const o of x?.ottava ?? []) {
    if (key(o.from) === key(at)) parts.push(`play an octave higher (${italian('8va')}) from ${placeText(passage, o.from, at, t)} to ${placeText(passage, o.to, at, t)}`);
  }
  return parts.map((p) => `, ${p}`).join('');
}

const ORDINAL_UK = ['', 'first', 'second', 'third', 'fourth', 'fifth'];

/** "first-time bar, bars 3 to 4" (US: "first ending, measures 3 to 4"); "first- and second-time bar" for several endings. */
export function voltaText(v: { fromBar: number; toBar: number; endings: number[] }, t: Terminology): string {
  const ord = v.endings.map((n) => ORDINAL_UK[n] ?? `${n}th`);
  const s = strings(t);
  const places = v.fromBar === v.toBar ? `${s.bar.toLowerCase()} ${v.fromBar + 1}` : `${s.barPlural.toLowerCase()} ${v.fromBar + 1} to ${v.toBar + 1}`;
  let what: string;
  if (t === 'us') {
    what = ord.length === 1 ? `${ord[0]} ending` : `${ord.slice(0, -1).join(', ')} and ${ord[ord.length - 1]} ending`;
  } else {
    what = ord.length === 1 ? `${ord[0]}-time bar` : `${ord.slice(0, -1).map((o) => `${o}-`).join(', ')} and ${ord[ord.length - 1]}-time bar`;
  }
  return `${what}, ${places}`;
}

/** Entries before and after a bar's events: repeat signs, segno, D.C. and so on. */
export function barSigns(passage: Passage, bar: number, t: Terminology = 'uk'): { before: string[]; after: string[] } {
  const b = passage.bars[bar];
  const before: string[] = [];
  const after: string[] = [];
  for (const v of passage.expression?.voltas ?? []) if (v.fromBar === bar) before.push(voltaText(v, t));
  if (b.repeatStart) before.push('start repeat');
  if (b.marker === 'segno') before.push(`${italian('segno')} sign`);
  if (b.endBarline === 'repeat-end') {
    const hasStart = passage.bars.slice(0, bar + 1).some((x) => x.repeatStart);
    after.push(`end repeat: go back to ${hasStart ? 'the start repeat' : 'the beginning'}`);
  }
  if (b.endBarline === 'double') after.push('double bar line');
  if (b.endBarline === 'final') after.push('final bar line');
  if (b.marker && b.marker !== 'segno') {
    const m = MARKER_TEXT[b.marker];
    after.push(`${italian(m.sign)}${m.then}`);
  }
  return { before, after };
}

function beatDuration(passage: Passage, beat?: Duration): Duration {
  if (beat) return beat;
  const { beats, beatUnit } = passage.time;
  const compound = beats === 6 || beats === 9 || beats === 12;
  const unit = compound ? beatUnit / 2 : beatUnit;
  const value: NoteValue = ({ 1: 'semibreve', 2: 'minim', 4: 'crotchet', 8: 'quaver', 16: 'semiquaver' } as Record<number, NoteValue>)[unit] ?? 'crotchet';
  return { value, dots: compound ? 1 : 0 };
}

/** "Tempo: Allegro, 120 crotchets a minute." (US: "quarter notes"). Empty when the passage has no tempo mark. */
export function tempoText(e: Engines, passage: Passage, t: Terminology): string {
  const tempo = passage.expression?.tempo;
  if (!tempo || (!tempo.text && tempo.bpm === undefined)) return '';
  const bits: string[] = [];
  if (tempo.text) bits.push(italian(tempo.text));
  if (tempo.bpm !== undefined) bits.push(`${tempo.bpm} ${e.rhythm.noteValueName(beatDuration(passage, tempo.beat), t)}s a minute`);
  return `Tempo: ${bits.join(', ')}.`;
}
