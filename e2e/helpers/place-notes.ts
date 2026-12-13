import type { Locator, Page } from '@playwright/test';
import { pitch } from '@/engine/pitch';
import type { Clef, Pitch } from '@/engine/types';

/** Keyboard driver for the place-notes question (docs/question-payloads.md 2.14), shared by the spec and screenshot scripts. */
export interface Blank {
  bar: number;
  event: number;
  head?: number;
}
export interface Payload {
  passage: { clef: Clef; key: { tonic: { letter: string; accidental: number }; mode: 'major' | 'minor' }; bars: { events: { kind: string; pitches: Pitch[] }[] }[] };
  blanks: Blank[];
  accidentals?: boolean;
}

export const model = (p: Payload, b: Blank): Pitch => p.passage.bars[b.bar]!.events[b.event]!.pitches[b.head ?? 0]!;

/** Where an empty blank starts: the first given head of the nearest earlier note, else the middle line (docs 2.14, keyboard table). */
export function referencePosition(p: Payload, blank: Blank): number {
  for (let bi = blank.bar; bi >= 0; bi--) {
    const events = p.passage.bars[bi]!.events;
    for (let ei = bi === blank.bar ? blank.event - 1 : events.length - 1; ei >= 0; ei--) {
      const ev = events[ei]!;
      if (ev.kind !== 'note') continue;
      const heads = ev.pitches.map((_, hi) => hi).filter((hi) => !p.blanks.some((b) => b.bar === bi && b.event === ei && (b.head === undefined || b.head === hi)));
      if (heads.length > 0) return pitch.stavePosition(ev.pitches[heads[0]!]!, p.passage.clef);
    }
  }
  return 4;
}

/** The sign key for what the model needs, or null when the key signature already gives it (and none is wanted). */
function signKey(p: Payload, m: Pitch, explicit: boolean): string | null {
  if (p.accidentals === false) return null;
  const ksig = pitch.signatureAccidentals(pitch.keySignature(p.passage.key as never)).find((pc) => pc.letter === m.letter)?.accidental ?? 0;
  if (!explicit && m.accidental === ksig) return null;
  return m.accidental === 1 ? '+' : m.accidental === -1 ? '-' : 'n';
}

/** Writes every blank with the keyboard alone: Up writes at the reference position, then Up and Down walk to the note. */
export async function writeAll(page: Page, root: Locator, p: Payload, how: 'right' | 'wrong' | 'explicit'): Promise<void> {
  const surface = root.getByTestId('stave-surface');
  await surface.focus();
  await page.keyboard.press('Home');
  // Pitches already held in a chord: the given heads, then each blank as it is written. Up and Down step over them.
  const heldIn = (blank: Blank, upTo: number): Set<number> => {
    const held = new Set<number>();
    const ev = p.passage.bars[blank.bar]!.events[blank.event]!;
    ev.pitches.forEach((pt, hi) => {
      const isBlank = p.blanks.some((b) => b.bar === blank.bar && b.event === blank.event && (b.head ?? 0) === hi);
      if (!isBlank) held.add(pitch.stavePosition(pt, p.passage.clef));
    });
    for (let j = 0; j < upTo; j++) {
      const o = p.blanks[j]!;
      if (o.bar === blank.bar && o.event === blank.event) held.add(written[j]!);
    }
    return held;
  };
  const written: number[] = [];
  for (let i = 0; i < p.blanks.length; i++) {
    const blank = p.blanks[i]!;
    const m = model(p, blank);
    const sharesChord = p.blanks.filter((b) => b.bar === blank.bar && b.event === blank.event).length > 1;
    // A wrong first note in a two-blank chord moves 1 step, so it cannot land on the other blank's right pitch.
    const shift = how === 'wrong' && i === 0 ? (sharesChord ? 1 : 2) : 0;
    const target = pitch.stavePosition(m, p.passage.clef) + shift;
    const held = heldIn(blank, i);
    const stepOver = (from: number, dir: 1 | -1, size: number): number => {
      let to = from + dir * size;
      while (held.has(to)) to += dir;
      return to;
    };
    let at = stepOver(referencePosition(p, blank) - 1, 1, 1);
    await page.keyboard.press('ArrowUp');
    while (at !== target) {
      const up = target > at;
      const big = Math.abs(target - at) >= 7;
      await page.keyboard.press(`${big ? 'Shift+' : ''}${up ? 'ArrowUp' : 'ArrowDown'}`);
      at = stepOver(at, up ? 1 : -1, big ? 7 : 1);
    }
    written.push(at);
    const sign = signKey(p, m, how === 'explicit');
    if (sign) await page.keyboard.press(sign);
    if (i < p.blanks.length - 1) await page.keyboard.press('ArrowRight');
  }
}

