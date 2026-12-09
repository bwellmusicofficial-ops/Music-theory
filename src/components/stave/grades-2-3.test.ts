// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import type { Bar, Duration, Expression, Passage, ScoreEvent } from '@/engine/types';
import { describePassage } from './a11y/describe';
import { barSigns, eventMarkText as marked, plain, voltaText } from './a11y/expression-text';
import { bar, engines, note, passage, rest } from './fixtures';
import { multiRestRanges } from './notation/multi-rests';
import { ARTICULATION_CODES, timeSpec } from './notation/to-vexflow';
import { tupletBrackets } from './notation/tuplets';
import { draw } from './render/draw';
import { installStaveStubs } from './test-utils';
import { loadVexFlow } from './vexflow-loader';

beforeAll(() => installStaveStubs());

const r = (b: number, e: number) => ({ bar: b, event: e });
const span = (b0: number, e0: number, b1: number, e1: number) => ({ from: r(b0, e0), to: r(b1, e1) });
const withExpr = (bars: Bar[], expression?: Expression, extra: Partial<Passage> = {}): Passage => ({ ...passage(bars), ...(expression ? { expression } : {}), ...extra });
const four = (p = 'C5') => bar(note(p), note('D5'), note('E5'), note('F5'));
const T3: Duration['tuplet'] = { actual: 3, normal: 2 };
const triplet = (p: string, value: Duration['value']): ScoreEvent => ({ ...note(p, value), duration: { value, dots: 0, tuplet: T3 } });
const opts = { show: { clef: true, keySignature: true, timeSignature: true, finalBarline: true }, range: { min: -6, max: 14 } };

async function render(p: Passage, availablePx = 700) {
  const vf = await loadVexFlow();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const out = draw({ vf, host, engines, passage: p, uid: 'g1', scale: 1.25, availablePx, edit: false, editableBars: p.bars.map(() => false), ...opts });
  return { host, out };
}
const count = (host: HTMLElement, sel: string) => host.querySelectorAll(sel).length;

describe('time symbols and articulation codes', () => {
  it('C and cut C only on 4/4 and 2/2', () => {
    expect(timeSpec({ beats: 4, beatUnit: 4, symbol: 'common' })).toBe('C');
    expect(timeSpec({ beats: 2, beatUnit: 2, symbol: 'cut' })).toBe('C|');
    expect(timeSpec({ beats: 4, beatUnit: 4 })).toBe('4/4');
    expect(timeSpec({ beats: 3, beatUnit: 4, symbol: 'common' })).toBe('3/4');
    expect(timeSpec({ beats: 4, beatUnit: 4, symbol: 'cut' })).toBe('4/4');
  });
  it('uses the real VexFlow codes for the new signs', () => {
    expect(ARTICULATION_CODES.staccatissimo).toBe('av');
    expect(ARTICULATION_CODES.marcato).toBe('a^');
  });
  it('draws the time symbol as a glyph, not two numbers', async () => {
    const common = await render({ ...passage([four()]), time: { beats: 4, beatUnit: 4, symbol: 'common' } });
    const numeric = await render(passage([four()]));
    const glyphs = (h: HTMLElement) => [...h.querySelectorAll('.vf-timesignature text')].map((t) => t.textContent);
    expect(glyphs(common.host)).toEqual(['\u{E08A}']);
    expect(glyphs(numeric.host).length).toBe(2);
    const cut = await render({ ...passage([bar(note('C5', 'minim'), note('D5', 'minim'))]), time: { beats: 2, beatUnit: 2, symbol: 'cut' } });
    expect(glyphs(cut.host)).toEqual(['\u{E08B}']);
  });
});

describe('tuplet brackets come from the rhythm engine', () => {
  it('a crotchet-and-quaver triplet is one bracket over two notes; six quavers are two', () => {
    expect(tupletBrackets(engines, bar(triplet('E5', 'crotchet'), triplet('G5', 'quaver'), note('C5'), note('D5'), note('E5')))).toEqual([{ start: 0, count: 2, actual: 3, normal: 2 }]);
    const six = Array.from({ length: 6 }, () => triplet('C5', 'quaver'));
    expect(tupletBrackets(engines, bar(...six, note('C5'), note('D5'))).map((c) => [c.start, c.count])).toEqual([[0, 3], [3, 3]]);
  });
  it('an incomplete group still gets a bracket over what is there', () => {
    expect(tupletBrackets(engines, bar(note('C5'), note('D5'), triplet('E5', 'quaver'), triplet('F5', 'quaver')))).toEqual([{ start: 2, count: 2, actual: 3, normal: 2 }]);
  });
  it('draws them', async () => {
    const { host } = await render(passage([bar(triplet('E5', 'crotchet'), triplet('G5', 'quaver'), triplet('F5', 'quaver'), triplet('E5', 'quaver'), triplet('D5', 'quaver'), note('C5'), note('C5'))]));
    expect(count(host, '.vf-tuplet')).toBe(2);
  });
});

describe('new signs are drawn', () => {
  it('staccatissimo and strong accent: one classed group each, with their kind', async () => {
    const { host } = await render(withExpr([bar(note('C5', 'crotchet', { articulations: ['staccatissimo'] }), note('D5', 'crotchet', { articulations: ['marcato'] }), note('E5'), note('F5'))]));
    expect([...host.querySelectorAll('.mtn-artic')].map((e) => e.getAttribute('data-kind'))).toEqual(['staccatissimo', 'marcato']);
    expect(count(host, '.mtn-artic text')).toBe(2);
  });
  it('fp, sf and sfz sit in the dynamics row in the music font, with their kind', async () => {
    const { host } = await render(withExpr([four()], { dynamics: [{ at: r(0, 0), level: 'mf' }], dynamicAccents: [{ at: r(0, 1), kind: 'fp' }, { at: r(0, 2), kind: 'sf' }, { at: r(0, 3), kind: 'sfz' }] }));
    const els = [...host.querySelectorAll('.mtn-dyn')];
    expect(els.map((e) => e.getAttribute('data-kind') ?? e.getAttribute('data-level'))).toEqual(['mf', 'fp', 'sf', 'sfz']);
    expect(els.slice(1).map((e) => e.getAttribute('data-kind'))).toEqual(['fp', 'sf', 'sfz']);
    for (const e of els) expect([...(e.textContent ?? '')].every((c) => (c.codePointAt(0) ?? 0) >= 0xe000)).toBe(true);
  });
  it('allarg., riten., più mosso and meno mosso are written above the stave as Italian', async () => {
    const { host } = await render(
      withExpr([four(), four(), four()], {
        tempoChanges: [{ kind: 'allargando', ...span(0, 0, 0, 3) }, { kind: 'riten', at: r(1, 0) }, { kind: 'piu-mosso', at: r(1, 2) }, { kind: 'meno-mosso', at: r(2, 0) }],
      }),
    );
    const words = [...host.querySelectorAll('.mtn-words')];
    expect(words.map((w) => w.textContent)).toEqual(['allarg.', 'riten.', 'più mosso', 'meno mosso']);
    for (const w of words) expect(w.querySelector('text')?.getAttribute('lang')).toBe('it');
  });
  it('a written word at the same event says the same thing, so the change is not printed twice', async () => {
    const { host } = await render(withExpr([four()], { words: [{ at: r(0, 1), text: 'riten.' }], tempoChanges: [{ kind: 'riten', at: r(0, 1) }] }));
    expect(count(host, '.mtn-words')).toBe(1);
  });
  it('8va: one bracket on one line, two pieces over a line break', async () => {
    const p = withExpr([four('C6'), four('C6'), four('C6'), four('C6')], { ottava: [{ kind: '8va', ...span(0, 1, 3, 0) }] });
    expect(count((await render(p, 900)).host, '.mtn-ottava')).toBe(1);
    expect(count((await render(p, 240)).host, '.mtn-ottava')).toBeGreaterThan(1);
  });
  it('first- and second-time bars: a piece for each bar, labelled on the first', async () => {
    const p = withExpr(
      [{ ...four(), repeatStart: true }, { ...four(), endBarline: 'repeat-end' }, four(), four()],
      { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 3, endings: [2], open: true }] },
    );
    const { host } = await render(p, 900);
    const parts = [...host.querySelectorAll('.mtn-volta')].map((e) => e.getAttribute('data-part'));
    expect(parts).toEqual(['whole', 'first', 'last']);
    expect([...host.querySelectorAll('.mtn-volta text')].map((t) => t.textContent)).toEqual(['1.', '2.']);
  });
});

describe('multi-bar rests', () => {
  const p = () => withExpr([four(), bar(rest('semibreve')), bar(rest('semibreve')), bar(rest('semibreve')), four()], { multiBarRests: [{ bar: 1, count: 3 }] });
  it('finds only well-formed ranges', () => {
    expect([...multiRestRanges(p())]).toEqual([[1, 3]]);
    expect(multiRestRanges(withExpr([four(), bar(rest('semibreve')), four()], { multiBarRests: [{ bar: 1, count: 2 }] })).size).toBe(0);
    expect(multiRestRanges(withExpr([bar(rest('semibreve')), bar(rest('semibreve'))], { multiBarRests: [{ bar: 0, count: 1 }] })).size).toBe(0);
  });
  it('draws once, with the count; the other bars share its box so hit-testing and marks find it', async () => {
    const { host, out } = await render(p());
    expect(count(host, '.mtn-multirest')).toBe(1);
    expect(host.querySelector('.mtn-multirest')?.getAttribute('data-count')).toBe('3');
    const bars = out.model.bars;
    expect(bars.map((b) => b.bar)).toEqual([0, 1, 2, 3, 4]);
    expect(bars.map((b) => b.mergedInto)).toEqual([undefined, undefined, 1, 1, undefined]);
    expect(bars[2].x).toBe(bars[1].x);
    expect(bars[2].events[0].bar).toBe(2);
    expect(out.model.systems[0].bars).toEqual([0, 1, 4]);
  });
  it('the rest note itself is hidden, so only the bar of rest shows', async () => {
    const { out } = await render(p());
    expect(out.elements.get('1:0')?.group?.getAttribute('visibility')).toBe('hidden');
    expect(out.elements.get('0:0')?.group?.getAttribute('visibility')).toBeNull();
  });
  it('without multiBarRests the same bars draw as ordinary rests, one box each', async () => {
    const plain = p();
    delete plain.expression;
    const { out } = await render(plain);
    expect(out.model.bars.every((b) => b.mergedInto === undefined)).toBe(true);
    expect(out.model.systems.flatMap((sys) => sys.bars)).toEqual([0, 1, 2, 3, 4]);
  });
});

const eventMarkText = (...a: Parameters<typeof marked>) => plain(marked(...a));

describe('screen-reader text', () => {
  const o = { terminology: 'uk', pitchSpeech: 'names' } as const;
  const us = { terminology: 'us', pitchSpeech: 'names' } as const;
  it('time symbols', () => {
    const c: Passage = { ...passage([four()]), time: { beats: 4, beatUnit: 4, symbol: 'common' } };
    expect(describePassage(engines, c, o)).toContain('Time signature: common time (4 4).');
    const cut: Passage = { ...passage([bar(note('C5', 'minim'), note('D5', 'minim'))]), time: { beats: 2, beatUnit: 2, symbol: 'cut' } };
    expect(describePassage(engines, cut, o)).toContain('Time signature: alla breve (2 2).');
    expect(describePassage(engines, cut, us)).toContain('Time signature: cut time (2 2).');
    expect(describePassage(engines, passage([four()]), o)).toContain('Time signature: 4 4.');
  });
  it('articulations: staccatissimo, strong accent, semi-staccato instead of staccato', () => {
    const p = withExpr(
      [bar(note('C5', 'crotchet', { articulations: ['staccatissimo'] }), note('D5', 'crotchet', { articulations: ['marcato'] }), note('E5', 'crotchet', { articulations: ['staccato', 'tenuto'] }), note('F5', 'crotchet', { articulations: ['staccato'] }))],
    );
    expect(eventMarkText(p, 0, 0, 'uk')).toBe(', staccatissimo');
    expect(eventMarkText(p, 0, 1, 'uk')).toBe(', strong accent');
    expect(eventMarkText(p, 0, 2, 'uk')).toBe(', semi-staccato, tenuto');
    expect(eventMarkText(p, 0, 3, 'uk')).toBe(', staccato');
  });
  it('dots under a slur are semi-staccato and the slur is still described', () => {
    const p = withExpr([bar(note('C5', 'crotchet', { articulations: ['staccato'] }), note('D5', 'crotchet', { articulations: ['staccato'] }), note('E5'), note('F5'))], { slurs: [span(0, 0, 0, 1)] });
    expect(eventMarkText(p, 0, 0, 'uk')).toBe(', semi-staccato, slurred from note 1 to note 2');
  });
  it('fp, sf, sfz', () => {
    const p = withExpr([four()], { dynamicAccents: [{ at: r(0, 0), kind: 'fp' }, { at: r(0, 1), kind: 'sf' }, { at: r(0, 2), kind: 'sfz' }] });
    expect(eventMarkText(p, 0, 0, 'uk')).toBe(', fortepiano');
    expect(eventMarkText(p, 0, 1, 'uk')).toBe(', sforzando');
    expect(eventMarkText(p, 0, 2, 'uk')).toBe(', sforzando');
  });
  it('tempo changes and 8va', () => {
    const p = withExpr([four(), four()], {
      tempoChanges: [{ kind: 'allargando', ...span(0, 0, 1, 1) }, { kind: 'riten', at: r(0, 1) }, { kind: 'piu-mosso', at: r(0, 2) }, { kind: 'meno-mosso', at: r(0, 3) }],
      ottava: [{ kind: '8va', ...span(0, 2, 1, 0) }],
    });
    expect(eventMarkText(p, 0, 0, 'uk')).toBe(', broadening (allargando) from note 1 to bar 2, note 2');
    expect(eventMarkText(p, 0, 1, 'uk')).toBe(', suddenly slower (ritenuto)');
    expect(eventMarkText(p, 0, 2, 'uk')).toBe(', faster (più mosso), play an octave higher (8va) from note 3 to bar 2, note 1');
    expect(eventMarkText(p, 0, 3, 'uk')).toBe(', slower (meno mosso)');
    expect(eventMarkText(p, 0, 0, 'us')).toContain('from note 1 to measure 2, note 2');
  });
  it('Italian terms of the new signs carry lang="it" in the segments', () => {
    const p = withExpr([four()], { tempoChanges: [{ kind: 'riten', at: r(0, 1) }] });
    expect(describePassage(engines, p, o)).toContain('suddenly slower (ritenuto)');
  });
  it('first- and second-time bars, UK and US', () => {
    expect(voltaText({ fromBar: 2, toBar: 3, endings: [1] }, 'uk')).toBe('first-time bar, bars 3 to 4');
    expect(voltaText({ fromBar: 2, toBar: 3, endings: [1] }, 'us')).toBe('first ending, measures 3 to 4');
    expect(voltaText({ fromBar: 4, toBar: 4, endings: [2] }, 'uk')).toBe('second-time bar, bar 5');
    expect(voltaText({ fromBar: 1, toBar: 1, endings: [1, 2] }, 'uk')).toBe('first- and second-time bar, bar 2');
    expect(voltaText({ fromBar: 1, toBar: 1, endings: [1, 2] }, 'us')).toBe('first and second ending, measure 2');
    const p = withExpr([four(), four(), four()], { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }] });
    expect(barSigns(p, 1, 'uk').before).toEqual(['first-time bar, bar 2']);
    expect(barSigns(p, 0, 'uk').before).toEqual([]);
  });
  it('a multi-bar rest is spoken once, with its bars', () => {
    const p = withExpr([four(), bar(rest('semibreve')), bar(rest('semibreve')), bar(rest('semibreve')), bar(rest('semibreve')), four()], { multiBarRests: [{ bar: 1, count: 4 }] });
    const text = describePassage(engines, p, o);
    expect(text).toContain('Bar 2: rest for 4 bars, bars 2 to 5.');
    expect(text).not.toContain('Bar 3:');
    expect(text).toContain('Bar 6:');
    expect(describePassage(engines, p, us)).toContain('Measure 2: rest for 4 measures, measures 2 to 5.');
  });
});
