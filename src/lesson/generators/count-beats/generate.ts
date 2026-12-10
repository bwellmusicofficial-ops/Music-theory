import { TheoryError } from '@/engine/api';
import { rhythm } from '@/engine/rhythm';
import type { Bar, Duration, Passage, Rng, Terminology, TimeSignature } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { Face } from '@/lesson/questions/shared';
import { T44, crotchetBeats, dur, isQuarterBeat, lengthOf, sameDuration, sameTime } from '../shared/bars';
import { beatsNumber, beatsText, crotchetsText } from '../shared/beats-text';
import { placeOptions, takeDistinct } from '../shared/options';
import { noteLink, plainTerm, term } from '../shared/terms';
import { demis, describeBeatLinked } from '../shared/value-text';
import { DEFAULT_TIMES, exchangePairs, fitsBar, isCrotchetTime, paramsSchema, type CountBeatsParams } from './params';

const capital = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
const text = (s: string): Face => ({ kind: 'text', text: s });
const timeText = (t: TimeSignature): string => `${t.beats}/${t.beatUnit}`;
const beatWord = (x: number): string => `${x} ${x === 1 ? 'beat' : 'beats'}`;
const pl = (d: Duration, t: Terminology): string => noteLink(d, t, { plural: true });

interface Wrong {
  value: number;
  reason: string;
}

function dotted(params: CountBeatsParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const values = params.values!;
  const options = params.options ?? 3;
  const d = rng.pick(values);
  const b = crotchetBeats(d);
  const correct = b * 1.5;
  const N = noteLink(d, t);
  const bT = crotchetsText(b);
  const halfT = crotchetsText(b / 2);
  const rightT = crotchetsText(correct);
  const candidates: Wrong[] = [
    { value: b, reason: `That is the plain ${N} without its dot. The dot adds half as much again: ${bT} plus ${halfT} is ${rightT}.` },
    { value: 2 * b, reason: `A dot adds half the note's length, not all of it. The dotted ${N} is ${bT} plus ${halfT}, which is ${rightT}.` },
    { value: b + 1, reason: `The dot adds half the note's own length (${halfT}), not a whole beat. The dotted ${N} lasts ${rightT}.` },
    ...[3 * b, correct + 1].map((x) => ({
      value: x,
      reason: `Half of the plain ${N}'s ${bT} is ${halfT}. Added on, that makes ${rightT}, not ${crotchetsText(x)}.`,
    })),
  ];
  const wrong = takeDistinct(candidates, options - 1, (c) => String(c.value), [String(correct)]);
  const placed = placeOptions<Face>(
    rng,
    text(rightT),
    wrong.map((w) => ({ face: text(crotchetsText(w.value)), reason: w.reason })),
  );
  return { type: 'multiple-choice', payload: placed, prompt: `How many beats does a dotted ${N} last?` };
}

function tie(params: CountBeatsParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const values = params.values!;
  const options = params.options ?? 3;
  const first = rng.pick(values);
  const second = rng.pick(values.filter((v) => !sameDuration(v, first)));
  const a = crotchetBeats(first);
  const b = crotchetBeats(second);
  const sum = a + b;
  const sumT = crotchetsText(sum);
  const candidates: Wrong[] = [
    { value: a, reason: `A tie joins the notes into one sound, so the second note counts too: ${crotchetsText(a)} plus ${crotchetsText(b)} is ${sumT}.` },
    { value: b, reason: `A tie joins the notes into one sound, so the first note counts too: ${crotchetsText(a)} plus ${crotchetsText(b)} is ${sumT}.` },
    { value: sum + 1, reason: `The tie itself adds no time. It joins the notes, so the total is ${crotchetsText(a)} plus ${crotchetsText(b)}, which is ${sumT}.` },
  ];
  const wrong = takeDistinct(candidates, options - 1, (c) => String(c.value), [String(sum)]);
  const placed = placeOptions<Face>(
    rng,
    text(sumT),
    wrong.map((w) => ({ face: text(crotchetsText(w.value)), reason: w.reason })),
  );
  return {
    type: 'multiple-choice',
    payload: placed,
    prompt: `A ${plainTerm('tie')} joins one ${noteLink(first, t)} and one ${noteLink(second, t)}. How many beats in all?`,
  };
}

function exchange(params: CountBeatsParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const options = params.options ?? 3;
  const pairs = exchangePairs(params.values!);
  const bigs = pairs.map((p) => p.big).filter((d, i, all) => all.findIndex((x) => sameDuration(x, d)) === i);
  const big = rng.pick(bigs);
  const { small, ratio: n } = rng.pick(pairs.filter((p) => sameDuration(p.big, big)));
  // A pool with an eighth-beat value writes every length as demisemiquavers (spec 4), never as "1/8 beat".
  const inDemis = params.values!.some((v) => !isQuarterBeat(v));
  const bigT = inDemis ? demis(lengthOf(big), t) : crotchetsText(crotchetBeats(big), T44, t);
  const reasonFor = (x: number): string => {
    const whole = lengthOf({ value: small.value, dots: 0 });
    const total = { n: whole.n * x, d: whole.d };
    if (!inDemis) {
      return `${x} ${x === 1 ? noteLink(small, t) : pl(small, t)} ${x === 1 ? 'lasts' : 'last'} ${crotchetsText(x * crotchetBeats(small), T44, t)} in all, but the ${noteLink(big, t)} lasts ${bigT}. You need ${n}.`;
    }
    // When the small note is itself the demisemiquaver, "x demisemiquavers last x demisemiquavers" says nothing.
    if (small.value === 'demisemiquaver') return `The ${noteLink(big, t)} lasts ${bigT}, so you need ${n}, not ${x}.`;
    return `${x} ${x === 1 ? noteLink(small, t) : pl(small, t)} ${x === 1 ? 'lasts' : 'last'} ${demis(total, t)} in all, but the ${noteLink(big, t)} lasts ${bigT}. You need ${n}.`;
  };
  const candidates = [2 * n, n % 2 === 0 ? n / 2 : 0, n + 2, n - 1 >= 2 ? n - 1 : 0].filter((x) => x >= 1);
  const wrong = takeDistinct(candidates, options - 1, String, [String(n)]);
  const placed = placeOptions<Face>(
    rng,
    text(String(n)),
    wrong.map((x) => ({ face: text(String(x)), reason: reasonFor(x) })),
  );
  return {
    type: 'multiple-choice',
    payload: placed,
    prompt: `How many ${pl(small, t)} last as long as one ${noteLink(big, t)}?`,
  };
}

function fits(params: CountBeatsParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const times = params.times ?? DEFAULT_TIMES;
  const time = rng.pick(times);
  // At most five notes (x/4 and listed bars), so the prompt stays short in both terminologies.
  const bar: Bar | null = fitsBar(rng, time, params.values!, params.showBar ?? false);
  if (!bar) throw new TheoryError('count-beats could not build a bar from these params');
  const barLink = term('bar', t);
  const crotchetOnly = times.every(isCrotchetTime);
  let placed;
  if (crotchetOnly) {
    const lengths = bar.events.map((e) => crotchetBeats(e.duration));
    const total = lengths.reduce((s, x) => s + x, 0);
    const sum = lengths.map((x) => beatsNumber(crotchetsText(x, T44, t))).join(' + ');
    placed = placeOptions<Face>(
      rng,
      text(timeText(time)),
      times
        .filter((x) => x.beats !== time.beats)
        .map((x) => ({
          face: text(timeText(x)),
          reason: `${timeText(x)} means ${beatWord(x.beats)} in each ${barLink}, but these notes add up to ${crotchetsText(total, T44, t)}: ${sum}.`,
        })),
    );
  } else {
    const total = rhythm.eventsLength(bar.events);
    placed = placeOptions<Face>(
      rng,
      text(timeText(time)),
      times
        .filter((x) => !sameTime(x, time))
        .map((x) => ({
          face: text(timeText(x)),
          reason: `${timeText(x)} has ${describeBeatLinked(x, t)}, but these notes last ${beatsText(total, x, t)}.`,
        })),
    );
  }
  if (params.showBar) {
    // The bar is shown as notation with the time signature hidden. No extra rng draw: the same seed gives the same bar.
    const passage: Passage = {
      clef: 'treble',
      key: { tonic: { letter: 'C', accidental: 0 }, mode: 'major' },
      time,
      bars: [bar],
    };
    return {
      type: 'multiple-choice',
      payload: { ...placed, exhibit: { kind: 'passage', passage, hideTime: true } },
      prompt: `This ${barLink} has no time signature. Which ${plainTerm('time-signature', 'time signature')} fits it?`,
    };
  }
  const notes = bar.events.map((e) => noteLink(e.duration, t)).join(', ');
  return {
    type: 'multiple-choice',
    payload: placed,
    prompt: `These notes fill one ${barLink}: ${notes}. Which ${plainTerm('time-signature', 'time signature')} fits?`,
  };
}

/** The count of beats in a `time` bar as text: "3 beats" in x/4 (as before), "3 minim beats", "3 quaver beats". */
const topText = (count: number, time: TimeSignature, t: Terminology): string =>
  isCrotchetTime(time) ? beatWord(count) : beatsText({ n: count, d: time.beatUnit }, time, t);

function meaning(params: CountBeatsParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const times = params.times ?? DEFAULT_TIMES;
  const options = params.options ?? 3;
  const time = rng.pick(times);
  const part = rng.pick(['top', 'bottom'] as const);
  const barLink = term('bar', t);
  const tt = timeText(time);
  const crotchet = dur('crotchet');
  const compound = rhythm.metreKind(time) === 'compound';
  const quaver = dur('quaver');

  if (part === 'top' && compound) {
    // 6/8, 9/8, 12/8: the beats are the dotted crotchets, not the top number (spec 4.1).
    const felt = rhythm.beatsPerBar(time);
    const top = time.beats;
    const candidates: Wrong[] = [top, top % 2 === 0 ? top / 2 : 0, felt + 1]
      .filter((x) => x >= 1)
      .map((x) => ({
        value: x,
        reason:
          x === top
            ? `${tt} has ${top} ${noteLink(quaver, t, { plural: true })} in each ${barLink}, but they are felt in threes: ${describeBeatLinked(time, t)}.`
            : `${tt} has ${describeBeatLinked(time, t)}, so each ${barLink} has ${beatWord(felt)}.`,
      }));
    const wrong = takeDistinct(candidates, options - 1, (c) => String(c.value), [String(felt)]);
    const placed = placeOptions<Face>(
      rng,
      text(beatWord(felt)),
      wrong.map((w) => ({ face: text(beatWord(w.value)), reason: w.reason })),
    );
    return { type: 'multiple-choice', payload: placed, prompt: `In ${tt}, how many beats are in each ${barLink}?` };
  }

  if (part === 'top') {
    const top = time.beats;
    const candidates: Wrong[] = [time.beatUnit, top + 1, top - 1, top + 2, top - 2]
      .filter((x) => x >= 1)
      .map((x) => ({
        value: x,
        reason:
          x === time.beatUnit
            ? `The bottom ${time.beatUnit} does not count the beats. The top number does: ${tt} has ${topText(top, time, t)} in each ${barLink}.`
            : `${topText(x, time, t)} would be ${x}/${time.beatUnit}. The top number of ${tt} is ${top}, so each ${barLink} has ${topText(top, time, t)}.`,
      }));
    const wrong = takeDistinct(candidates, options - 1, (c) => String(c.value), [String(top)]);
    const placed = placeOptions<Face>(
      rng,
      text(topText(top, time, t)),
      wrong.map((w) => ({ face: text(topText(w.value, time, t)), reason: w.reason })),
    );
    return { type: 'multiple-choice', payload: placed, prompt: `In ${tt} time, how many beats are in each ${barLink}?` };
  }

  if (compound) {
    const counted = `The ${barLink} is counted in ${noteLink(quaver, t, { plural: true })}`;
    const inThrees = `${tt} is counted in ${noteLink(quaver, t, { plural: true })}, three in each dotted ${noteLink(crotchet, t)} beat`;
    const wrongs = [
      {
        face: text(`Each beat is the ${noteLink(quaver, t)}`),
        reason: `In compound time the beat is a dotted ${noteLink(crotchet, t)}, three ${noteLink(quaver, t, { plural: true })} long. The 8 tells you the ${barLink} is counted in ${noteLink(quaver, t, { plural: true })}.`,
      },
      { face: text(`Each beat is the ${noteLink(crotchet, t)}`), reason: `The 8 stands for the ${noteLink(quaver, t)}: ${inThrees}.` },
      { face: text(`There are 8 beats in each ${barLink}`), reason: `The 8 stands for the ${noteLink(quaver, t)}: ${inThrees}.` },
    ];
    const placed = placeOptions<Face>(rng, text(counted), wrongs.slice(0, options - 1));
    return { type: 'multiple-choice', payload: placed, prompt: `In ${tt}, what does the bottom number ${time.beatUnit} tell you?` };
  }

  const beatName = (d: Duration) => `Each beat is the ${noteLink(d, t)}`;
  // The note the bottom number stands for: 4 crotchet, 2 minim, 8 quaver.
  const right = time.beatUnit === 4 ? crotchet : time.beatUnit === 2 ? dur('minim') : quaver;
  const pool =
    time.beatUnit === 4
      ? [dur('minim'), dur('quaver'), dur('semibreve')]
      : [crotchet, time.beatUnit === 2 ? quaver : dur('minim'), dur('semibreve')];
  const wrong = takeDistinct(pool, options - 1, (d) => d.value, [right.value]);
  const placed = placeOptions<Face>(
    rng,
    text(beatName(right)),
    wrong.map((d) => {
      const n = Math.round(1 / (rhythm.durationLength(d).n / rhythm.durationLength(d).d));
      return {
        face: text(beatName(d)),
        reason:
          time.beatUnit === 4
            ? `A bottom number of ${n} stands for the ${noteLink(d, t)}. The 4 stands for the ${noteLink(crotchet, t)}, so each beat in ${tt} is a ${noteLink(crotchet, t)}.`
            : `A bottom number of ${n} stands for the ${noteLink(d, t)}. The ${time.beatUnit} stands for the ${noteLink(right, t)}, so each beat in ${tt} is the ${noteLink(right, t)}.`,
      };
    }),
  );
  return { type: 'multiple-choice', payload: placed, prompt: `In ${tt}, what does the bottom number ${time.beatUnit} tell you?` };
}

/** `ask: 'metre'`: name a time signature as simple or compound and duple, triple or quadruple (spec 4.1). */
function metre(params: CountBeatsParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const times = params.times ?? DEFAULT_TIMES;
  const options = params.options ?? 3;
  const time = rng.pick(times);
  const kind = rhythm.metreKind(time) as 'simple' | 'compound';
  const count = rhythm.beatsPerBar(time);
  const COUNTS = [2, 3, 4];
  const words: Record<number, string> = { 2: 'duple', 3: 'triple', 4: 'quadruple' };
  const numbers: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four' };
  const name = (k: string, c: number): string => capital(`${k} ${words[c]}`);
  const other = kind === 'simple' ? 'compound' : 'simple';
  const candidates = [...COUNTS.filter((c) => c !== count).map((c) => ({ kind, count: c })), { kind: other, count }];
  const reasonFor = (k: string, c: number): string =>
    `${name(k, c)} would have ${numbers[c]} beats in a ${term('bar', t)}${k === 'compound' ? ', each split into three' : ''}. ${timeText(time)} has ${describeBeatLinked(time, t)}.`;
  const placed = placeOptions<Face>(
    rng,
    text(name(kind, count)),
    candidates.slice(0, options - 1).map((c) => ({ face: text(name(c.kind, c.count)), reason: reasonFor(c.kind, c.count) })),
  );
  return { type: 'multiple-choice', payload: placed, prompt: `What kind of time is ${timeText(time)}?` };
}

/** docs/generators-grade-1.md 3.4 and docs/generators-grades-2-3.md 4.1: rng order per `ask` is given there. */
export function generate(params: CountBeatsParams, rng: Rng, t: Terminology): GeneratedQuestion {
  switch (params.ask ?? 'dotted') {
    case 'dotted':
      return dotted(params, rng, t);
    case 'tie':
      return tie(params, rng, t);
    case 'exchange':
      return exchange(params, rng, t);
    case 'fits':
      return fits(params, rng, t);
    case 'meaning':
      return meaning(params, rng, t);
    case 'metre':
      return metre(params, rng, t);
  }
}

export const countBeats: QuestionGenerator<CountBeatsParams> = {
  id: 'count-beats',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
