import type { EventRef, Passage } from '../types';
import { exprOf, layoutOf, place, resolve } from './util';
import { isWholeBarRest } from '../rhythm/metre';
import { voltaGroups } from './order';
import { suddenChanges, tempoSpans } from './tempo';

const BPM_MIN = 20;
const BPM_MAX = 240;
const WORDS_MAX = 24;

const KIND_NAME = {
  cresc: 'crescendo',
  dim: 'diminuendo',
  accel: 'accelerando',
  rit: 'ritardando',
  rall: 'rallentando',
  allargando: 'allargando',
  riten: 'ritenuto',
  'piu-mosso': 'più mosso',
  'meno-mosso': 'meno mosso',
} as const;

const MARKER_NAME = {
  segno: 'segno',
  fine: 'Fine',
  dc: 'D.C.',
  'dc-al-fine': 'D.C. al Fine',
  ds: 'D.S.',
  'ds-al-fine': 'D.S. al Fine',
} as const;

const bpmOk = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= BPM_MIN && v <= BPM_MAX;

/**
 * Checks every rule of docs/expression.md section 2. Returns plain-English
 * messages (empty when the markings are valid), each naming the bar and event
 * ("Bar 2, note 3: ..."). Events are counted from 1 and rests are counted.
 * Never throws on a badly shaped passage; shape is the schemas' job.
 *
 * Beyond the written rules it also reports tempo changes that overlap each
 * other (the tempo map cannot follow two at once), the way hairpins may not.
 */
export function validateExpression(passage: Passage): string[] {
  const problems: string[] = [];
  const layout = layoutOf(passage);
  const x = exprOf(passage);
  const nBars = passage.bars.length;

  /** Rule 1: the reference must point at an event. */
  const at = (ref: EventRef, what: string): number | undefined => {
    const i = resolve(layout, ref);
    if (i !== undefined) return i;
    const bar = Number.isInteger(ref?.bar) ? ref.bar : -1;
    const where = `Bar ${bar + 1}, event ${Number.isInteger(ref?.event) ? ref.event + 1 : '?'}`;
    if (bar < 0 || bar >= nBars) {
      problems.push(`${where}: ${what} points at a bar that does not exist (the passage has ${nBars})`);
    } else {
      const count = passage.bars[bar]!.events.length;
      problems.push(`${where}: ${what} points at an event that does not exist (bar ${bar + 1} has ${count})`);
    }
    return undefined;
  };
  const span = (from: EventRef, to: EventRef, what: string): [number, number] | undefined => {
    const a = at(from, what);
    const b = at(to, what);
    if (a === undefined || b === undefined) return undefined;
    if (b < a) {
      problems.push(`${place(passage, to)}: ${what} ends before it starts (it starts at ${place(passage, from).toLowerCase()})`);
      return undefined;
    }
    return [a, b];
  };

  // Rule 3: dynamics.
  const dynAt = new Map<number, string>();
  for (const d of x.dynamics) {
    const i = at(d.at, 'this dynamic');
    if (i === undefined) continue;
    if (dynAt.has(i)) {
      problems.push(`${place(passage, d.at)}: there is more than one dynamic on this event`);
      continue;
    }
    dynAt.set(i, d.level);
  }
  let previous: string | undefined;
  for (const i of [...dynAt.keys()].sort((a, b) => a - b)) {
    const level = dynAt.get(i)!;
    if (level === previous) {
      const f = layout.flat[i]!;
      problems.push(
        `${place(passage, { bar: f.bar, event: f.event })}: the dynamic ${level} is the same as the one before it; two dynamics in a row must be different`,
      );
    }
    previous = level;
  }

  // Slurs (rule 2).
  for (const s of x.slurs) {
    const a = at(s.from, 'this slur');
    const b = at(s.to, 'this slur');
    if (a === undefined || b === undefined) continue;
    if (layout.flat[a]!.ev.kind !== 'note') problems.push(`${place(passage, s.from)}: a slur must start on a note`);
    if (layout.flat[b]!.ev.kind !== 'note') problems.push(`${place(passage, s.to)}: a slur must end on a note`);
    if (b < a) {
      problems.push(`${place(passage, s.to)}: a slur ends before it starts (it starts at ${place(passage, s.from).toLowerCase()})`);
    } else if (a === b) {
      problems.push(`${place(passage, s.from)}: a slur must join two or more different notes, but this one starts and ends on the same note`);
    }
  }

  // Hairpins (rules 2 and 4).
  const hairpins: { from: EventRef; to: EventRef; range: [number, number]; kind: 'cresc' | 'dim' }[] = [];
  for (const h of x.hairpins) {
    const range = span(h.from, h.to, `this ${KIND_NAME[h.kind]} hairpin`);
    if (range) hairpins.push({ from: h.from, to: h.to, range, kind: h.kind });
  }
  hairpins.forEach((h, k) => {
    const earlier = hairpins.slice(0, k).find((o) => h.range[0] <= o.range[1] && o.range[0] <= h.range[1]);
    if (earlier) {
      problems.push(
        `${place(passage, h.from)}: this ${KIND_NAME[h.kind]} hairpin overlaps the ${KIND_NAME[earlier.kind]} hairpin that starts at ${place(passage, earlier.from).toLowerCase()}`,
      );
    }
  });

  // Tempo (rule 5).
  if (x.tempo?.bpm !== undefined && !bpmOk(x.tempo.bpm)) {
    problems.push(`Bar 1, event 1: the metronome mark must be ${BPM_MIN} to ${BPM_MAX} beats a minute (got ${String(x.tempo.bpm)})`);
  }
  const changeRanges: { range: [number, number]; from: EventRef; kind: 'accel' | 'rit' | 'rall' | 'allargando' }[] = [];
  const suddenRefs: { i: number; at: EventRef; kind: keyof typeof KIND_NAME }[] = [];
  for (const c of x.tempoChanges) {
    if (c.kind === 'a-tempo') continue;
    const ref = 'from' in c ? c.from : c.at;
    const kind = c.kind;
    const what = `this ${KIND_NAME[kind]}`;
    if ('from' in c) {
      const range = span(c.from, c.to, what);
      if (range) changeRanges.push({ range, from: c.from, kind: c.kind as 'accel' | 'rit' | 'rall' | 'allargando' });
    } else {
      const i = at(c.at, what);
      if (i !== undefined) suddenRefs.push({ i, at: c.at, kind });
    }
    if (c.toBpm !== undefined && !bpmOk(c.toBpm)) {
      problems.push(
        `${place(passage, ref)}: the target tempo of ${what} must be ${BPM_MIN} to ${BPM_MAX} beats a minute (got ${String(c.toBpm)})`,
      );
    }
  }
  changeRanges.forEach((c, k) => {
    const earlier = changeRanges.slice(0, k).find((o) => c.range[0] <= o.range[1] && o.range[0] <= c.range[1]);
    if (earlier) {
      problems.push(
        `${place(passage, c.from)}: this ${KIND_NAME[c.kind]} overlaps the ${KIND_NAME[earlier.kind]} that starts at ${place(passage, earlier.from).toLowerCase()}`,
      );
    }
  });
  for (const sc of suddenRefs) {
    const inside = changeRanges.find((c) => sc.i >= c.range[0] && sc.i <= c.range[1]);
    if (inside) {
      problems.push(
        `${place(passage, sc.at)}: this ${KIND_NAME[sc.kind]} sits inside the ${KIND_NAME[inside.kind]} that starts at ${place(passage, inside.from).toLowerCase()}; a sudden change must come before or after a gradual one`,
      );
    }
  }
  const ended = tempoSpans(passage, layout);
  const sudden = suddenChanges(passage, layout);
  for (const c of x.tempoChanges) {
    if (c.kind !== 'a-tempo') continue;
    const i = at(c.at, 'this a tempo');
    if (i === undefined) continue;
    if (!ended.some((s) => s.i1 < i) && !sudden.some((s) => s.i < i)) {
      problems.push(`${place(passage, c.at)}: a tempo must come after an accelerando, ritardando or rallentando that has ended`);
    }
  }

  // Rule 6: words.
  for (const w of x.words) {
    if (at(w.at, 'this word marking') === undefined) continue;
    const len = typeof w.text === 'string' ? w.text.length : 0;
    if (len < 1 || len > WORDS_MAX) {
      problems.push(`${place(passage, w.at)}: words must be 1 to ${WORDS_MAX} characters (got ${len})`);
    }
  }

  // Rule 7: repeats and navigation (bar-level).
  const anyStart = passage.bars.some((b) => b.repeatStart);
  // The repeat end that closes a second or later bracket of a volta group shares the section's start sign.
  const voltaRepeatEnds = new Set<number>();
  for (const group of voltaGroups(passage)) group.slice(1).forEach((v) => voltaRepeatEnds.add(v.toBar));
  let open: number | null = null;
  let closedOne = false;
  passage.bars.forEach((bar, b) => {
    if (bar.repeatStart) {
      if (open !== null) problems.push(`Bar ${b + 1}: this start repeat comes before the repeat started in bar ${open + 1} has been closed`);
      open = b;
    }
    if (bar.endBarline === 'repeat-end' && voltaRepeatEnds.has(b) && open === null) {
      closedOne = true;
    } else if (bar.endBarline === 'repeat-end') {
      if (open !== null) {
        open = null;
      } else if (!anyStart && !closedOne) {
        // No start sign anywhere: the repeat goes back to the beginning.
      } else {
        problems.push(`Bar ${b + 1}: this repeat end has no start repeat sign before it`);
      }
      closedOne = true;
    }
  });
  if (open !== null) problems.push(`Bar ${(open as number) + 1}: this start repeat has no repeat end after it`);

  const segnos = passage.bars.flatMap((bar, b) => (bar.marker === 'segno' ? [b] : []));
  segnos.slice(1).forEach((b) => {
    problems.push(`Bar ${b + 1}: only one segno is allowed (the first is in bar ${segnos[0]! + 1})`);
  });
  const hasFine = passage.bars.some((bar) => bar.marker === 'fine');
  passage.bars.forEach((bar, b) => {
    const m = bar.marker;
    if ((m === 'ds' || m === 'ds-al-fine') && segnos.length === 0) {
      problems.push(`Bar ${b + 1}: ${MARKER_NAME[m]} needs a segno marked in the passage`);
    }
    if ((m === 'dc-al-fine' || m === 'ds-al-fine') && !hasFine) {
      problems.push(`Bar ${b + 1}: ${MARKER_NAME[m]} needs a Fine marked in the passage`);
    }
  });

  // Rule 8: a tied continuation carries no articulation or pause.
  layout.flat.forEach((f, i) => {
    if (!layout.continuation[i] || f.ev.kind !== 'note') return;
    if ((f.ev.articulations ?? []).length > 0 || f.ev.fermata) {
      problems.push(
        `${place(passage, { bar: f.bar, event: f.event })}: this note continues a tie, so it cannot have its own articulation or pause; put it on the first note of the tie`,
      );
    }
  });

  // Rule 9: each articulation at most once; no staccato with staccatissimo, no accent with strong accent.
  layout.flat.forEach((f) => {
    if (f.ev.kind !== 'note') return;
    const arts = f.ev.articulations ?? [];
    const where = place(passage, { bar: f.bar, event: f.event });
    for (const a of new Set(arts.filter((name, k) => arts.indexOf(name) !== k))) {
      problems.push(`${where}: this note has ${a} written twice`);
    }
    if (arts.includes('staccato') && arts.includes('staccatissimo')) {
      problems.push(`${where}: a note cannot be both staccato and staccatissimo`);
    }
    if (arts.includes('accent') && arts.includes('marcato')) {
      problems.push(`${where}: a note cannot have both an accent and a strong accent`);
    }
  });

  // Rule 10: dynamic accents (fp, sf, sfz).
  const accentAt = new Set<number>();
  for (const a of x.dynamicAccents) {
    const i = at(a.at, `this ${a.kind}`);
    if (i === undefined) continue;
    const f = layout.flat[i]!;
    if (f.ev.kind !== 'note') {
      problems.push(`${place(passage, a.at)}: ${a.kind} must be on a note, not a rest`);
    } else if (layout.continuation[i]) {
      problems.push(`${place(passage, a.at)}: this note continues a tie, so it cannot have ${a.kind}; put it on the first note of the tie`);
    }
    if (accentAt.has(i)) {
      problems.push(`${place(passage, a.at)}: there is more than one of fp, sf and sfz on this event`);
    }
    accentAt.add(i);
    if (dynAt.has(i)) {
      problems.push(`${place(passage, a.at)}: ${a.kind} and the dynamic ${dynAt.get(i)} cannot share one note; use one or the other`);
    }
  }

  // Rule 11: octave signs (8va).
  const octaves: { range: [number, number]; from: EventRef }[] = [];
  for (const o of x.ottava) {
    const range = span(o.from, o.to, 'this 8va');
    if (!range) continue;
    if (layout.flat[range[0]]!.ev.kind !== 'note') problems.push(`${place(passage, o.from)}: an 8va must start on a note`);
    if (layout.flat[range[1]]!.ev.kind !== 'note') problems.push(`${place(passage, o.to)}: an 8va must end on a note`);
    const earlier = octaves.find((e) => range[0] <= e.range[1] && e.range[0] <= range[1]);
    if (earlier) {
      problems.push(`${place(passage, o.from)}: this 8va overlaps the 8va that starts at ${place(passage, earlier.from).toLowerCase()}`);
    }
    octaves.push({ range, from: o.from });
  }

  // Rule 12: first- and second-time bars (volta brackets).
  const brackets = x.voltas.map((v) => ({ ...v }));
  const barOk = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < nBars;
  const good = brackets.filter((v) => {
    if (!barOk(v.fromBar) || !barOk(v.toBar)) {
      problems.push(`Bar ${Number.isInteger(v.fromBar) ? v.fromBar + 1 : '?'}: this first- or second-time bracket points at a bar that does not exist (the passage has ${nBars})`);
      return false;
    }
    if (v.toBar < v.fromBar) {
      problems.push(`Bar ${v.fromBar + 1}: this first- or second-time bracket ends (bar ${v.toBar + 1}) before it starts`);
      return false;
    }
    const e = v.endings;
    if (!Array.isArray(e) || e.length === 0 || e.some((n, k) => !Number.isInteger(n) || n < 1 || (k > 0 && n <= e[k - 1]!))) {
      problems.push(`Bar ${v.fromBar + 1}: the endings of this bracket must be whole numbers from 1, in ascending order`);
      return false;
    }
    return true;
  });
  good.sort((a, b) => a.fromBar - b.fromBar);
  const voltaGroupsChecked: (typeof good)[] = [];
  good.forEach((v) => {
    const group = voltaGroupsChecked[voltaGroupsChecked.length - 1];
    const prev = group?.[group.length - 1];
    if (prev && v.fromBar <= prev.toBar) {
      problems.push(`Bar ${v.fromBar + 1}: this bracket overlaps the one that starts at bar ${prev.fromBar + 1}`);
    } else if (group && prev && v.fromBar === prev.toBar + 1) {
      group.push(v);
    } else {
      voltaGroupsChecked.push([v]);
    }
  });
  for (const group of voltaGroupsChecked) {
    const first = group[0]!;
    if (first.fromBar < 1) {
      problems.push(`Bar 1: a first- or second-time bracket needs at least one bar of the repeated section before it`);
    }
    const flat = group.flatMap((v) => v.endings);
    if (flat.some((n, k) => n !== k + 1)) {
      problems.push(
        `Bar ${first.fromBar + 1}: the endings in this group of brackets must read 1, 2, 3 and so on, each number once (got ${flat.join(', ')})`,
      );
    }
    group.forEach((v, k) => {
      const closes = passage.bars[v.toBar]!.endBarline === 'repeat-end';
      if (k < group.length - 1 && !closes) {
        problems.push(`Bar ${v.toBar + 1}: the bar that ends an ending other than the last needs a repeat end`);
      } else if (k === group.length - 1 && closes) {
        problems.push(`Bar ${v.toBar + 1}: the last ending must not end with a repeat end`);
      }
    });
  }

  // Rule 13: multi-bar rests.
  const restRanges: { from: number; to: number }[] = [];
  for (const m of x.multiBarRests) {
    if (!barOk(m.bar) || !Number.isInteger(m.count)) {
      problems.push(`Bar ${Number.isInteger(m.bar) ? m.bar + 1 : '?'}: this multi-bar rest points at a bar that does not exist (the passage has ${nBars})`);
      continue;
    }
    if (m.count < 2) {
      problems.push(`Bar ${m.bar + 1}: a multi-bar rest must cover at least 2 bars (got ${m.count})`);
      continue;
    }
    const to = m.bar + m.count - 1;
    if (to >= nBars) {
      problems.push(`Bar ${m.bar + 1}: this multi-bar rest runs past the end of the passage (the passage has ${nBars} bars)`);
      continue;
    }
    const earlier = restRanges.find((r) => m.bar <= r.to && r.from <= to);
    if (earlier) {
      problems.push(`Bar ${m.bar + 1}: this multi-bar rest overlaps the one that starts at bar ${earlier.from + 1}`);
      continue;
    }
    restRanges.push({ from: m.bar, to });
    for (let b = m.bar; b <= to; b++) {
      const bar = passage.bars[b]!;
      if (!isWholeBarRest(bar.events, passage.time)) {
        problems.push(`Bar ${b + 1}: this bar is inside a multi-bar rest, so it must be a whole-bar rest`);
      }
      if (b > m.bar) {
        if (bar.repeatStart) problems.push(`Bar ${b + 1}: a start repeat cannot sit inside a multi-bar rest`);
        if (bar.marker) problems.push(`Bar ${b + 1}: a ${MARKER_NAME[bar.marker]} sign cannot sit inside a multi-bar rest`);
        if (x.voltas.some((v) => v.fromBar === b)) problems.push(`Bar ${b + 1}: a first- or second-time bracket cannot start inside a multi-bar rest`);
      }
      if (b < to && bar.endBarline !== undefined && bar.endBarline !== 'single') {
        problems.push(`Bar ${b + 1}: only the last bar of a multi-bar rest can end with a ${bar.endBarline} bar line`);
      }
    }
  }
  if (restRanges.length > 0) {
    const refs: { ref: EventRef; what: string }[] = [
      ...x.dynamics.map((d) => ({ ref: d.at, what: 'dynamic' })),
      ...x.hairpins.flatMap((h) => [{ ref: h.from, what: 'hairpin' }, { ref: h.to, what: 'hairpin' }]),
      ...x.slurs.flatMap((s) => [{ ref: s.from, what: 'slur' }, { ref: s.to, what: 'slur' }]),
      ...x.tempoChanges.flatMap((c) => ('from' in c ? [{ ref: c.from, what: 'tempo change' }, { ref: c.to, what: 'tempo change' }] : [{ ref: c.at, what: 'tempo change' }])),
      ...x.words.map((w) => ({ ref: w.at, what: 'word marking' })),
      ...x.dynamicAccents.map((a) => ({ ref: a.at, what: a.kind })),
      ...x.ottava.flatMap((o) => [{ ref: o.from, what: '8va' }, { ref: o.to, what: '8va' }]),
    ];
    for (const { ref, what } of refs) {
      const r = restRanges.find((m) => Number.isInteger(ref?.bar) && ref.bar > m.from && ref.bar <= m.to);
      if (r) problems.push(`Bar ${ref.bar + 1}: this ${what} points into the multi-bar rest that starts at bar ${r.from + 1}; only its first bar can be marked`);
    }
  }

  return problems;
}
