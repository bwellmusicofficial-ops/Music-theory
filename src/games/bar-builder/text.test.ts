import { describe, expect, it } from 'vitest';
import { adviceText, barWord, contentsText, countText, feedbackText, fillState, lengthText, timeText } from './text';
import { eventOf, tileId, type Tile } from './challenge';
import { durationOf } from './families';

const T = (b: number, u: 2 | 4 | 8) => ({ beats: b, beatUnit: u });
const tile = (kind: 'note' | 'rest', value: Tile['duration']['value'], extra: { dots?: 1; triplet?: true } = {}): Tile => ({
  id: tileId(kind, { value, ...extra }),
  kind,
  duration: durationOf({ value, ...extra }),
});

describe('wording', () => {
  it('says lengths the way each time signature is counted (owner ruling 7)', () => {
    expect(feedbackText('short', { n: 1, d: 4 }, T(4, 4), 'uk')).toBe('The bar is 1 beat short.');
    expect(feedbackText('long', { n: 3, d: 8 }, T(4, 4), 'uk')).toBe('The bar is 1½ beats over.');
    expect(feedbackText('short', { n: 1, d: 2 }, T(2, 2), 'uk')).toBe('The bar is 1 minim beat short.');
    expect(feedbackText('long', { n: 3, d: 8 }, T(6, 8), 'uk')).toBe('The bar is 3 quavers over.');
    expect(feedbackText('short', { n: 1, d: 8 }, T(6, 8), 'uk')).toBe('The bar is 1 quaver short.');
    expect(feedbackText('short', { n: 1, d: 12 }, T(4, 4), 'uk')).toBe('The bar is ⅓ beat short.');
  });
  it('follows the terminology switch', () => {
    expect(feedbackText('long', { n: 3, d: 8 }, T(6, 8), 'us')).toBe('The measure is 3 eighth notes over.');
    expect(barWord('us')).toBe('measure');
    expect(contentsText([eventOf(tile('note', 'crotchet')), eventOf(tile('rest', 'crotchet'))], 'us')).toBe('quarter note, quarter rest');
  });
  it('advice says what to do', () => {
    expect(adviceText('short', { n: 1, d: 4 }, T(4, 4), 'uk')).toBe('Add 1 beat.');
    expect(adviceText('long', { n: 1, d: 2 }, T(4, 4), 'uk')).toBe('Take away 2 beats.');
  });
  it('zero is plural and the count names the whole bar', () => {
    expect(lengthText({ n: 0, d: 1 }, T(4, 4), 'uk')).toBe('0 beats');
    expect(lengthText({ n: 0, d: 1 }, T(6, 8), 'uk')).toBe('0 quavers');
    expect(countText({ n: 1, d: 2 }, T(4, 4), 'uk')).toBe('2 beats of 4 beats');
    expect(countText({ n: 3, d: 8 }, T(6, 8), 'uk')).toBe('3 quavers of 6 quavers');
  });
  it('names the contents, dotted notes and triplets included', () => {
    expect(contentsText([], 'uk')).toBe('nothing yet');
    expect(contentsText([eventOf(tile('note', 'crotchet', { dots: 1 })), eventOf(tile('note', 'quaver', { triplet: true })), eventOf(tile('rest', 'minim'))], 'uk')).toBe(
      'dotted crotchet, triplet quaver, minim rest',
    );
  });
  it('time text carries the engine description of the pulse', () => {
    expect(timeText(T(6, 8), 'uk')).toBe('6/8: two dotted crotchet beats in a bar, with three quavers in each beat');
    expect(timeText(T(2, 2), 'uk')).toBe('2/2: two minim beats in a bar');
  });
  it('fill state compares with the bar length', () => {
    expect(fillState({ n: 1, d: 2 }, T(4, 4))).toBe('short');
    expect(fillState({ n: 1, d: 1 }, T(4, 4))).toBe('full');
    expect(fillState({ n: 5, d: 4 }, T(4, 4))).toBe('long');
  });
});
