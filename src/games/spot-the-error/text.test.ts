import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { DECKS, ERROR_KINDS } from './decks';
import { generateItem, kindsOf } from './generate';
import { captionOf, explainText, lengthText, restsText, signatureWords, whereText } from './text';
import { pitch } from '@/engine/pitch';
import { rhythm } from '@/engine/rhythm';

describe('words', () => {
  it('counts lengths with the beats helper: beats, minim beats, quavers in compound time', () => {
    expect(lengthText({ n: 3, d: 4 }, { beats: 3, beatUnit: 4 }, 'uk')).toBe('3 beats');
    expect(lengthText({ n: 1, d: 2 }, { beats: 2, beatUnit: 2 }, 'uk')).toBe('1 minim beat');
    expect(lengthText({ n: 3, d: 8 }, { beats: 6, beatUnit: 8 }, 'uk')).toBe('3 quavers');
    expect(lengthText({ n: 3, d: 8 }, { beats: 6, beatUnit: 8 }, 'us')).toContain('eighth note');
  });
  it('names rests and key signatures from the engine', () => {
    const q = { value: 'quaver', dots: 0 } as const;
    expect(restsText([q, q], 'uk')).toBe('two quaver rests');
    expect(restsText([q, { value: 'crotchet', dots: 1 }], 'us')).toBe('an eighth rest and a dotted quarter rest');
    expect(signatureWords(0)).toBe('no sharps or flats');
    expect(signatureWords(pitch.keySignature(pitch.keyFromSignature(-2, 'major')))).toBe('2 flats (B♭, E♭)');
  });

  for (const deck of DECKS) {
    it(`${deck.id}: every kind has a caption and an explanation that names the right place, in UK and US words`, () => {
      for (const [kind] of kindsOf(deck)) {
        for (let seed = 1; seed <= 15; seed += 1) {
          const item = generateItem(deck.id, createRng(seed * 31), undefined, kind);
          for (const t of ['uk', 'us'] as const) {
            expect(captionOf(item, t).length).toBeGreaterThan(5);
            const why = explainText(item, t);
            expect(why, `${kind} ${seed}`).not.toMatch(/Something is wrong|undefined|NaN|\[\[/);
            expect(whereText(item.target, t).length).toBeGreaterThan(2);
            if (t === 'us') expect(why).not.toMatch(/\b(crotchet|quaver|minim|semibreve|semiquaver)\b/);
            if (t === 'us' && ['beats', 'rests', 'beaming'].includes(kind)) expect(why).not.toMatch(/\bbars?\b/i);
          }
        }
      }
    });
  }

  it('a beats explanation says how far out the bar is', () => {
    const item = generateItem('grade-1', createRng(2), undefined, 'beats');
    const why = explainText(item, 'uk');
    expect(why).toMatch(/adds up to .+, but \d\/\d needs .+\. It is .+ too (long|short)\./);
    expect(rhythm.barLength(item.passage.time).n).toBeGreaterThan(0);
  });
  it('all kinds are named', () => {
    expect(ERROR_KINDS).toHaveLength(7);
  });
});
