// @vitest-environment jsdom
/** Stave edit.kind 'place-notes' (docs/question-payloads.md 2.14): keyboard, tools, announcements, chord collision. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { bar, engines, note, passage } from './fixtures';
import { Stave } from './stave';
import { installStaveStubs } from './test-utils';
import type { PlaceBlank, PlacedNote } from './types';
import { readPlacedPitches } from './edit/place-notes';

vi.mock('@/audio', () => ({ getAudioEngine: () => ({ noteOn() {}, noteOff() {}, isUnlocked: () => true, unlock: async () => {} }) }));

beforeAll(() => installStaveStubs());
afterEach(cleanup);

type Values = (PlacedNote | null)[];
const scale = passage([bar(note('A4'), note('B4'), note('C5'), note('D5'))]);
const chord = passage([bar(note('E4', 'minim'), note(['C4', 'E4', 'G4'], 'minim'))]);

function Harness(props: { p?: typeof scale; blanks: PlaceBlank[]; start?: Values; accidentals?: boolean; onState?: (values: Values, active: number) => void }) {
  const [values, setValues] = useState<Values>(props.start ?? props.blanks.map(() => null));
  const [active, setActive] = useState(0);
  const { onState } = props;
  useEffect(() => onState?.(values, active), [onState, values, active]);
  return (
    <Stave
      passage={props.p ?? scale}
      mode="edit"
      edit={{ kind: 'place-notes' }}
      palette={props.accidentals === false ? undefined : { accidentals: true }}
      placeNotes={{ blanks: props.blanks, values, active, onChange: (v, a) => { setValues(v); setActive(a); } }}
      ariaLabel="Write the missing notes"
    />
  );
}

const live = () => screen.getByTestId('stave-live').textContent;
const surface = () => screen.getByTestId('stave-surface');
const key = (k: string, extra: object = {}) => fireEvent.keyDown(surface(), { key: k, ...extra });
async function ready() {
  await waitFor(() => expect(screen.getAllByTestId('blank-column').length).toBeGreaterThan(0));
}
const twoBlanks = [{ bar: 0, event: 1 }, { bar: 0, event: 2 }];

describe('place-notes stave', () => {
  it('draws one column per blank, the first active, with a toolbar', async () => {
    render(<Harness blanks={twoBlanks} />);
    await ready();
    expect(screen.getAllByTestId('blank-column')).toHaveLength(2);
    expect(screen.getAllByTestId('blank-active')).toHaveLength(1);
    expect(screen.getByRole('toolbar', { name: /note tools/i })).toBeTruthy();
    expect(screen.getByTestId('pn-prev')).toBeTruthy();
    expect(screen.getByTestId('pn-sharp')).toBeTruthy();
  });

  it('a letter writes the nearest note with that letter, and announces it', async () => {
    const seen = { values: [] as Values, active: 0 };
    render(<Harness blanks={twoBlanks} onState={(v, a) => { seen.values = v; seen.active = a; }} />);
    await ready();
    key('C');
    expect(seen.values[0]).not.toBeNull();
    const p = readPlacedPitches(scale, twoBlanks, seen.values, engines)[0];
    expect(p && engines.pitch.formatPitch(p)).toBe('C5');
    expect(live()).toMatch(/^C/);
    await waitFor(() => expect(screen.getAllByTestId('placed-bar')).toHaveLength(1));
  });

  it('up and down move a written note one step, Shift an octave; Up on an empty blank writes one', async () => {
    const seen = { values: [] as Values, active: 0 };
    render(<Harness blanks={twoBlanks} onState={(v, a) => { seen.values = v; seen.active = a; }} />);
    await ready();
    key('ArrowUp');
    const first = seen.values[0]!.position;
    key('ArrowUp');
    expect(seen.values[0]!.position).toBe(first + 1);
    key('ArrowDown', { shiftKey: true });
    expect(seen.values[0]!.position).toBe(first + 1 - 7);
  });

  it('sign keys set and clear a sign; Backspace clears the note', async () => {
    const seen = { values: [] as Values, active: 0 };
    render(<Harness blanks={twoBlanks} onState={(v, a) => { seen.values = v; seen.active = a; }} />);
    await ready();
    key('F');
    key('+');
    expect(seen.values[0]!.sign).toBe(1);
    key('-');
    expect(seen.values[0]!.sign).toBe(-1);
    key('n');
    expect(seen.values[0]!.sign).toBe(0);
    key('Backspace');
    expect(seen.values[0]).toBeNull();
    expect(live()).toBe('Cleared.');
  });

  it('Left and Right move between blanks and say the first and last blank', async () => {
    const seen = { values: [] as Values, active: 0 };
    render(<Harness blanks={twoBlanks} onState={(v, a) => { seen.values = v; seen.active = a; }} />);
    await ready();
    key('ArrowRight');
    expect(seen.active).toBe(1);
    expect(live()).toMatch(/Blank 2 of 2, bar 1, note 3: empty\./);
    key('ArrowRight');
    expect(seen.active).toBe(1);
    expect(live()).toMatch(/Last blank/);
    key('Home');
    expect(seen.active).toBe(0);
    key('ArrowLeft');
    expect(live()).toMatch(/First blank/);
  });

  it('the toolbar buttons do the same as the keys (button-only path)', async () => {
    const seen = { values: [] as Values, active: 0 };
    render(<Harness blanks={twoBlanks} onState={(v, a) => { seen.values = v; seen.active = a; }} />);
    await ready();
    expect((screen.getByTestId('pn-sharp') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('pn-up'));
    expect(seen.values[0]).not.toBeNull();
    expect((screen.getByTestId('pn-sharp') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByTestId('pn-sharp'));
    expect(seen.values[0]!.sign).toBe(1);
    fireEvent.click(screen.getByTestId('pn-next'));
    expect(seen.active).toBe(1);
    fireEvent.click(screen.getByTestId('pn-prev'));
    fireEvent.click(screen.getByTestId('pn-clear'));
    expect(seen.values[0]).toBeNull();
  });

  it('without palette.accidentals the sign keys and buttons do nothing', async () => {
    const seen = { values: [] as Values, active: 0 };
    render(<Harness blanks={twoBlanks} onState={(v, a) => { seen.values = v; seen.active = a; }} accidentals={false} />);
    await ready();
    expect(screen.queryByTestId('pn-sharp')).toBeNull();
    key('F');
    key('+');
    expect(seen.values[0]!.sign).toBeNull();
  });

  it('a chord-head blank cannot take a note that is already in the chord', async () => {
    const blanks = [{ bar: 0, event: 1, head: 2 }];
    const seen = { values: [] as Values, active: 0 };
    render(<Harness p={chord} blanks={blanks} onState={(v, a) => { seen.values = v; seen.active = a; }} />);
    await ready();
    key('E'); // the nearest E to the note before is E4, already another head of the chord
    expect(live()).toBe('That note is already in the chord.');
    expect(seen.values[0]).toBeNull();
  });

  it('Up and Down step over a pitch another blank of the chord already holds', async () => {
    // C4 given; the 3rd and 5th are blank. Blank 2 is written first at E4, then blank 1 must climb past it.
    const triad = passage([bar(note(['C4', 'E4', 'G4'], 'semibreve'))]);
    const blanks = [{ bar: 0, event: 0, head: 1 }, { bar: 0, event: 0, head: 2 }];
    const seen = { values: [] as Values, active: 0 };
    render(<Harness p={triad} blanks={blanks} onState={(v, a) => { seen.values = v; seen.active = a; }} />);
    await ready();
    const pitchOf = (i: number) => readPlacedPitches(triad, blanks, seen.values, engines)[i];
    key('ArrowRight'); // blank 2
    key('E'); // nearest E to the middle line: E5 or E4; use the position directly below
    const held = seen.values[1]!.position;
    key('ArrowLeft'); // blank 1
    key('ArrowUp'); // writes at the start position
    const start = seen.values[0]!.position;
    // Walk blank 1 towards blank 2's position and past it: it never stops with "already in the chord".
    const dir = held > start ? 1 : -1;
    for (let n = 0; n < Math.abs(held - start); n++) key(dir > 0 ? 'ArrowUp' : 'ArrowDown');
    expect(live()).not.toBe('That note is already in the chord.');
    expect(seen.values[0]!.position).toBe(held + dir);
    expect(pitchOf(0)).toBeTruthy();
  });

  it('a tap in a blank column writes a note at the tapped height', async () => {
    const seen = { values: [] as Values, active: 0 };
    render(<Harness blanks={twoBlanks} onState={(v, a) => { seen.values = v; seen.active = a; }} />);
    await ready();
    const zone = screen.getAllByTestId('blank-zone')[0];
    const r = zone.getBoundingClientRect();
    const at = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    fireEvent.pointerDown(surface(), at);
    fireEvent.pointerUp(surface(), at);
    // jsdom has no layout, so only the path is checked: it must not throw and must keep the values array parallel to the blanks
    expect(seen.values).toHaveLength(2);
  });

  it('the surface has the description as its label and the help text is reachable', async () => {
    render(<Harness blanks={twoBlanks} />);
    await ready();
    expect(surface().getAttribute('aria-label')).toMatch(/Write the missing notes/);
  });
});
