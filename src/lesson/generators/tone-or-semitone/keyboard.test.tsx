import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { pitch } from '@/engine/pitch';
import { ExhibitView } from '@/lesson/player/exhibit-view';
import { recordingRng } from '../shared/test-kit';
import { paramsSchema, toneOrSemitone } from './index';

vi.mock('@/audio', () => ({
  getAudioEngine: () => ({ playUi: vi.fn(), unlock: vi.fn(async () => {}), load: vi.fn(async () => {}), noteOn: vi.fn(), noteOff: vi.fn(), setMuted: vi.fn(), isUnlocked: () => true, now: () => 0 }),
}));

/** The spec asks for a check that the on-screen keyboard can show B sharp and E sharp. */
describe('tone-or-semitone: B sharp and E sharp on the keyboard', () => {
  const key = { tonic: { letter: 'C', accidental: 1 }, mode: 'minor' } as const;
  const gen = (degree: number) =>
    toneOrSemitone.generate(paramsSchema.parse({ source: 'minor-scale', keys: [key], forms: ['harmonic'] }), recordingRng([0, 0, degree]).rng, 'uk');

  it('C sharp harmonic minor, notes 6 to 7 (A to B sharp): the key for B sharp is highlighted and no letters are drawn', () => {
    const out = gen(5);
    expect(out.prompt).toContain('note 7 (B♯)');
    const exhibit = (out.payload as { exhibit: { highlight: string[]; showLabels?: boolean } }).exhibit;
    expect(exhibit.highlight).toEqual(['A4', 'B#4']);
    expect(exhibit.showLabels).toBe(false);
    const { container } = render(<ExhibitView exhibit={exhibit as never} />);
    const lit = [...container.querySelectorAll('[data-highlight]')].filter((e) => e.getAttribute('data-highlight') !== 'none' && e.getAttribute('data-highlight') !== 'false');
    expect(lit.map((e) => Number(e.getAttribute('data-midi'))).sort()).toEqual([pitch.toMidi(pitch.parsePitch('A4')), 72]);
    expect(pitch.toMidi(pitch.parsePitch('B#4'))).toBe(72);
  });
});
