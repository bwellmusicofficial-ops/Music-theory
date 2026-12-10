import { describe, expect, it } from 'vitest';
import { rhythm } from '@/engine/rhythm';
import type { TimeSignature } from '@/engine/types';
import { GRADE_TIMES, dur } from './bars';
import { demis, describeBeatLinked, isCountable, isEighthBeat, usesDemis } from './value-text';

const strip = (s: string) => s.replace(/\[\[[^|\]]+\|([^\]]*)\]\]/g, '$1');
const T = (beats: number, beatUnit: 2 | 4 | 8): TimeSignature => ({ beats, beatUnit });

describe('describeBeatLinked', () => {
  it.each(GRADE_TIMES.flatMap((t) => (['uk', 'us'] as const).map((terminology) => [`${t.beats}/${t.beatUnit}`, t, terminology] as const)))(
    '%s %s: with the links removed it is the engine sentence',
    (_n, time, terminology) => {
      expect(strip(describeBeatLinked(time, terminology))).toBe(rhythm.describeBeat(time, terminology));
    },
  );

  it('links the note values and the bar', () => {
    expect(describeBeatLinked(T(6, 8), 'uk')).toBe('two dotted [[crotchet|crotchet]] beats in a [[bar|bar]], with three [[quaver|quavers]] in each beat');
    expect(describeBeatLinked(T(2, 2), 'us')).toBe('two [[minim|half note]] beats in a [[bar|measure]]');
  });
});

describe('eighth beats and demisemiquavers', () => {
  it('knows which values are an eighth of a beat', () => {
    expect(isEighthBeat(dur('demisemiquaver'))).toBe(true);
    expect(isEighthBeat(dur('semiquaver', 1))).toBe(true); // 3/32
    expect(isEighthBeat(dur('semiquaver', 2))).toBe(false); // 7/64
    expect(isEighthBeat(dur('demisemiquaver', 1))).toBe(false); // 3/64
    expect(isEighthBeat(dur('breve'))).toBe(true);
  });

  it('writes lengths as demisemiquavers, singular for one', () => {
    // By hand: a semibreve is 32 demisemiquavers, a dotted quaver 6, a demisemiquaver 1.
    expect(demis({ n: 1, d: 1 }, 'uk')).toBe('32 [[demisemiquaver|demisemiquavers]]');
    expect(demis({ n: 3, d: 16 }, 'uk')).toBe('6 [[demisemiquaver|demisemiquavers]]');
    expect(demis({ n: 1, d: 32 }, 'uk')).toBe('1 [[demisemiquaver|demisemiquaver]]');
    expect(demis({ n: 1, d: 32 }, 'us')).toBe('1 [[demisemiquaver|thirty-second note]]');
    expect(demis({ n: 2, d: 1 }, 'us')).toBe('64 [[demisemiquaver|thirty-second notes]]');
    expect(() => demis({ n: 1, d: 64 }, 'uk')).toThrow();
  });

  it('a value is countable when it is a whole number of quarters of the time\'s count unit', () => {
    // 4/4 counts crotchets: a semiquaver is a quarter, a demisemiquaver an eighth.
    expect(isCountable(dur('semiquaver'), T(4, 4))).toBe(true);
    expect(isCountable(dur('demisemiquaver'), T(4, 4))).toBe(false);
    // 2/2 counts minims: a quaver is a quarter, a semiquaver an eighth.
    expect(isCountable(dur('quaver'), T(2, 2))).toBe(true);
    expect(isCountable(dur('semiquaver'), T(2, 2))).toBe(false);
    // 6/8 counts quavers: a demisemiquaver is a quarter of a quaver.
    expect(isCountable(dur('demisemiquaver'), T(6, 8))).toBe(true);
    expect(isCountable(dur('crotchet', 1), T(6, 8))).toBe(true);
  });

  it('a question writes demisemiquavers when any value is an eighth beat or not countable', () => {
    expect(usesDemis([dur('crotchet'), dur('semiquaver')], T(4, 4))).toBe(false);
    expect(usesDemis([dur('crotchet'), dur('demisemiquaver')], T(4, 4))).toBe(true);
    expect(usesDemis([dur('crotchet'), dur('semiquaver', 1)], T(4, 4))).toBe(true);
    expect(usesDemis([dur('crotchet'), dur('semiquaver')], T(2, 2))).toBe(true);
    expect(usesDemis([dur('breve'), dur('semibreve')], T(4, 4))).toBe(false);
  });
});
