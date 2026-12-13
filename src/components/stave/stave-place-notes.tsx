'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { pitch } from '@/engine/pitch';
import { rhythm } from '@/engine/rhythm';
import type { Accidental, Letter, Pitch } from '@/engine/types';
import {
  announceBlank,
  announceWrittenNote,
  describePlaceNotes,
  PLACE_NOTES_HELP,
  PLACE_NOTES_LABELS,
  PLACE_NOTES_MESSAGES,
} from './a11y/place-notes-text';
import { MESSAGES, SURFACE_ROLE_DESCRIPTION } from './a11y/strings';
import {
  DEFAULT_RANGE,
  FLAT_GLYPH,
  LOUPE_MIN_ABOVE_PX,
  LOUPE_OFFSET_PX,
  LOUPE_SIZE_PX,
  NATURAL_GLYPH,
  SCALES,
  SHARP_GLYPH,
  SLOP_MOUSE_PX,
  SLOP_TOUCH_PX,
} from './constants';
import { nearestLetterPosition, otherHeadPositions, buildPlaceDisplay, readPlacedPitches, referencePosition, type PlaceDisplay } from './edit/place-notes';
import { setStaveLayout } from './layout-registry';
import { clientToUnits, positionAtY, snapPosition, yAtPosition } from './layout/hit-test';
import { decorate } from './render/decorate';
import { draw, type DrawOutput } from './render/draw';
import './stave.css';
import { StaveLoupe } from './stave-loupe';
import { StaveOverlay, type OverlayHandle } from './stave-overlay';
import { createStaveSound } from './stave-sound';
import type { Engines, LayoutModel, PlacedNote, StaveProps } from './types';
import { hashPassage } from './use-edit-history';
import { fontsReady, loadVexFlow, type VexFlowModule } from './vexflow-loader';

const engines: Engines = { pitch, rhythm };
const FALLBACK_WIDTH_PX = 640;
/** The narrowest a blank's column may be on screen (CSS px): a comfortable touch target. */
export const BLANK_COLUMN_MIN_PX = 44;
const SIGN_GLYPHS: Record<number, string> = { [-1]: FLAT_GLYPH, 0: NATURAL_GLYPH, 1: SHARP_GLYPH };

/** One place a learner can write: the column of one event, holding one or more blanks (chord heads share a column). */
export interface BlankColumn {
  event: { bar: number; event: number };
  blanks: number[];
  system: number;
  left: number;
  right: number;
  centreX: number;
}

/** The columns of the blanks, in units: at least `minPx` wide on screen, never overlapping a neighbour. Pure. */
export function blankColumns(model: LayoutModel, blanks: { bar: number; event: number }[], minPx = BLANK_COLUMN_MIN_PX): BlankColumn[] {
  const byEvent = new Map<string, BlankColumn>();
  blanks.forEach((b, i) => {
    const key = `${b.bar}:${b.event}`;
    const hit = byEvent.get(key);
    if (hit) {
      hit.blanks.push(i);
      return;
    }
    const bar = model.bars.find((x) => x.bar === b.bar);
    const ev = bar?.events[b.event];
    if (!bar || !ev) return;
    const half = Math.max(minPx / 2 / model.scale, (ev.colRight - ev.colLeft) / 2);
    byEvent.set(key, { event: b, blanks: [i], system: bar.system, left: ev.centreX - half, right: ev.centreX + half, centreX: ev.centreX });
  });
  const cols = [...byEvent.values()];
  // Neighbours on the same line meet halfway when they would overlap.
  for (const sys of model.systems) {
    const row = cols.filter((c) => c.system === sys.index).sort((a, b) => a.centreX - b.centreX);
    for (let k = 0; k + 1 < row.length; k++) {
      if (row[k].right > row[k + 1].left) {
        const mid = (row[k].centreX + row[k + 1].centreX) / 2;
        row[k].right = mid;
        row[k + 1].left = mid;
      }
    }
  }
  return cols;
}

/** The least distance on screen, in px, between neighbouring blank columns' centres on one line (Infinity when there is no pair). */
export function minBlankSpacingPx(model: LayoutModel, blanks: { bar: number; event: number }[]): number {
  const cols = blankColumns(model, blanks, 0);
  let least = Infinity;
  for (const sys of model.systems) {
    const row = cols.filter((c) => c.system === sys.index).sort((a, b) => a.centreX - b.centreX);
    for (let k = 0; k + 1 < row.length; k++) least = Math.min(least, (row[k + 1].centreX - row[k].centreX) * model.scale);
  }
  return least;
}

interface Gesture {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  rect: DOMRect;
  col: BlankColumn;
  blank: number;
  position: number;
  moved: boolean;
}

interface Drawn {
  out: DrawOutput;
  display: PlaceDisplay;
}

type ToolId = 'prev' | 'next' | 'up' | 'down' | 'flat' | 'natural' | 'sharp' | 'clear';

/**
 * Stave for `edit.kind: 'place-notes'` (docs/question-payloads.md 2.14): the passage is locked music with blanks the learner
 * writes pitches into. Pointer, keyboard and a button-only toolbar all do the same things. The parent owns the values.
 */
export function StavePlaceNotesView(props: StaveProps) {
  const { passage, ariaLabel, marks } = props;
  const pn = props.placeNotes;
  const blanks = useMemo(() => pn?.blanks ?? [], [pn?.blanks]);
  const values = useMemo(() => pn?.values ?? [], [pn?.values]);
  const active = pn?.active ?? 0;
  const terminology = props.terminology ?? 'uk';
  const speech = props.pitchSpeech ?? 'names';
  const signsOn = Boolean(props.palette?.accidentals);
  const scale = SCALES[props.size ?? 'lg'];
  const rawId = useId();
  const uid = `mtn${rawId.replace(/[^A-Za-z0-9_-]/g, '')}`;
  const speak = useMemo(() => ({ terminology, pitchSpeech: speech }) as const, [terminology, speech]);

  // The positions a note may take: the stave's own limits, narrowed by `range`.
  const range = useMemo(() => {
    let min = DEFAULT_RANGE.min;
    let max = DEFAULT_RANGE.max;
    if (props.range) {
      const lo = pitch.stavePosition(props.range.low, passage.clef);
      const hi = pitch.stavePosition(props.range.high, passage.clef);
      min = Math.max(min, Math.min(lo, hi));
      max = Math.min(max, Math.max(lo, hi));
    }
    return { min, max };
  }, [props.range, passage.clef]);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<OverlayHandle>(null);
  const loupeRef = useRef<SVGSVGElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const loupePos = useRef<{ x: number; y: number } | null>(null);

  const [vf, setVf] = useState<VexFlowModule | null>(null);
  const [fontTick, setFontTick] = useState(0);
  const [availablePx, setAvailablePx] = useState(0);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [loupe, setLoupe] = useState<{ gx: number; gy: number } | null>(null);
  const [live, setLive] = useState('');

  const [staveSound] = useState(() => createStaveSound());
  useLayoutEffect(() => {
    staveSound.setEnabled(props.sound !== false);
  }, [staveSound, props.sound]);
  useEffect(() => () => staveSound.dispose(), [staveSound]);

  // Always-current values for event handlers.
  const latest = useRef({ pn, blanks, values, active, passage, speak, signsOn, range, drawn, terminology });
  useLayoutEffect(() => {
    latest.current = { pn, blanks, values, active, passage, speak, signsOn, range, drawn, terminology };
  });

  const announce = useCallback((text: string) => {
    setLive((prev) => (prev.replace(/​/g, '') === text ? text + '​' : text));
  }, []);

  // --- loading VexFlow (client only) --------------------------------------------------
  useEffect(() => {
    let alive = true;
    const wasReady = fontsReady();
    void loadVexFlow().then((m) => {
      if (alive) setVf(m);
    });
    const onLoaded = () => {
      if (!wasReady) setFontTick((t) => t + 1);
    };
    document.fonts?.addEventListener?.('loadingdone', onLoaded);
    return () => {
      alive = false;
      document.fonts?.removeEventListener?.('loadingdone', onLoaded);
    };
  }, []);

  // --- width ---------------------------------------------------------------------------
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const w = Math.floor(root.getBoundingClientRect().width);
      setAvailablePx(w > 0 ? w : FALLBACK_WIDTH_PX);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    ro.observe(root);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // --- draw ----------------------------------------------------------------------------
  const blanksKey = JSON.stringify(blanks);
  const valuesKey = JSON.stringify(values);
  const passageHash = hashPassage(passage);
  const rangeKey = JSON.stringify(range);
  const showKey = JSON.stringify(props.show ?? null);
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!vf || !host || availablePx <= 0) return;
    abortGesture();
    const display = buildPlaceDisplay(engines, passage, blanks, values);
    const blankBars = [...new Set(blanks.map((b) => b.bar))];
    let px = BLANK_COLUMN_MIN_PX;
    let out: DrawOutput | null = null;
    // Draw, measure the blanks' spacing on screen, and widen the bars until every column is wide enough
    // (the planner then puts fewer bars on a line). A few rounds suffice; a bar that cannot fit scrolls.
    for (let attempt = 0; attempt < 5; attempt++) {
      out = draw({
        vf,
        host,
        engines,
        passage: display.passage,
        uid,
        scale,
        availablePx,
        edit: true,
        editableBars: passage.bars.map(() => false),
        range,
        readRange: null,
        noFit: true,
        minEventPx: Object.fromEntries(blankBars.map((b) => [b, px])),
        show: {
          clef: props.show?.clef !== false,
          keySignature: props.show?.keySignature !== false,
          timeSignature: props.show?.timeSignature !== false,
          finalBarline: props.show?.finalBarline !== false,
        },
      });
      const spacing = minBlankSpacingPx(out.model, blanks);
      if (spacing >= BLANK_COLUMN_MIN_PX - 0.5 || !Number.isFinite(spacing)) break;
      px *= (BLANK_COLUMN_MIN_PX / spacing) * 1.03;
    }
    if (!out) return;
    // Stand-ins for empty blanks stay invisible; written notes take the accent colour.
    display.hidden.forEach((k) => out!.elements.get(k)?.group?.setAttribute('visibility', 'hidden'));
    for (const pl of display.placed) {
      const group = out.elements.get(`${pl.bar}:${pl.event}`)?.group;
      if (!group) continue;
      if (!pl.chord) group.classList.add('mtn-placed');
      else group.querySelectorAll('.vf-notehead')[pl.rank]?.classList.add('mtn-placed');
    }
    if (canvasRef.current) setStaveLayout(canvasRef.current, out.model);
    setDrawn({ out, display });
    // Redraw only when the music, the blanks, what is written, the width or the fonts change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vf, passageHash, blanksKey, valuesKey, availablePx, scale, fontTick, rangeKey, showKey, uid]);

  const model = drawn?.out.model;
  const marksKey = JSON.stringify(marks ?? null);
  useLayoutEffect(() => {
    if (drawn) decorate(drawn.out.elements, { marks });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, marksKey]);

  const cols = useMemo(() => (model ? blankColumns(model, blanks) : []), [model, blanks]);

  // --- changing values -------------------------------------------------------------------
  const currentPitch = (vals: (PlacedNote | null)[], i: number): Pitch | null => {
    const l = latest.current;
    return readPlacedPitches(l.passage, l.blanks, vals, engines)[i] ?? null;
  };

  /** Writes `note` (or clears, with null) into blank `i`, makes it active, and speaks and sounds the result. */
  const setBlank = useCallback(
    (i: number, note: PlacedNote | null, opts: { silent?: boolean } = {}) => {
      const l = latest.current;
      if (!l.pn) return;
      const next = l.values.slice();
      next[i] = note;
      l.pn.onChange(next, i);
      if (opts.silent) return;
      if (note === null) {
        announce(PLACE_NOTES_MESSAGES.cleared);
        return;
      }
      announce(announceWrittenNote(engines, l.passage, l.blanks, next, i, l.speak));
      const p = readPlacedPitches(l.passage, l.blanks, next, engines)[i];
      if (p) staveSound.play([p]);
    },
    [announce, staveSound],
  );

  /** Moves blank `i` to `position` unless it is off the stave or already used by another head of its chord. */
  const writePosition = useCallback(
    (i: number, position: number, direction?: 'high' | 'low'): boolean => {
      const l = latest.current;
      if (position > l.range.max) {
        announce(MESSAGES.tooHigh);
        return false;
      }
      if (position < l.range.min) {
        announce(MESSAGES.tooLow);
        return false;
      }
      void direction;
      if (otherHeadPositions(engines, l.passage, l.blanks, l.values, i).includes(position)) {
        announce(MESSAGES.inChord);
        return false;
      }
      setBlank(i, { position, sign: l.values[i]?.sign ?? null });
      return true;
    },
    [announce, setBlank],
  );

  const activate = (i: number) => {
    const l = latest.current;
    if (!l.pn) return;
    l.pn.onChange(l.values, i);
    announce(announceBlank(engines, l.passage, l.blanks, l.values, i, l.speak));
  };

  const goTo = (target: number, end?: 'first' | 'last') => {
    const l = latest.current;
    if (l.blanks.length === 0) {
      announce(PLACE_NOTES_MESSAGES.noBlanks);
      return;
    }
    const clamped = Math.min(l.blanks.length - 1, Math.max(0, target));
    if (end && clamped === l.active) {
      announce(end === 'first' ? PLACE_NOTES_MESSAGES.first : PLACE_NOTES_MESSAGES.last);
      return;
    }
    activate(clamped);
  };

  /** The position a blank starts from: where it is, else near the music before it. */
  const startFor = (i: number): number => {
    const l = latest.current;
    return l.values[i]?.position ?? referencePosition(engines, l.passage, l.blanks, l.blanks[i]);
  };

  const step = (delta: number) => {
    const l = latest.current;
    const i = l.active;
    if (!l.blanks[i]) return;
    const cur = l.values[i];
    // An empty blank is written where it would start; moving it comes with the next press.
    let target = cur ? cur.position + delta : startFor(i);
    // Step over any pitch another head of the chord already holds, so the next free step is reached.
    const taken = otherHeadPositions(engines, l.passage, l.blanks, l.values, i);
    while (taken.includes(target) && target >= l.range.min && target <= l.range.max) target += delta < 0 ? -1 : 1;
    writePosition(i, target, delta > 0 ? 'high' : 'low');
  };

  const setSign = (sign: Accidental) => {
    const l = latest.current;
    const i = l.active;
    const cur = l.values[i];
    if (!l.signsOn) {
      announce(MESSAGES.notAvailable);
      return;
    }
    if (!cur) {
      announce(PLACE_NOTES_MESSAGES.writeFirst);
      return;
    }
    setBlank(i, { position: cur.position, sign: cur.sign === sign ? null : sign });
  };

  const clearActive = () => {
    const l = latest.current;
    if (!l.blanks[l.active]) return;
    if (!l.values[l.active]) {
      announce(PLACE_NOTES_MESSAGES.cleared);
      return;
    }
    setBlank(l.active, null);
  };

  const playActive = () => {
    const l = latest.current;
    const p = currentPitch(l.values, l.active);
    if (p) staveSound.play([p]);
  };

  const writeLetter = (letter: Letter) => {
    const l = latest.current;
    const i = l.active;
    if (!l.blanks[i]) return;
    const from = startFor(i);
    const pos = nearestLetterPosition(engines, l.passage.clef, letter, from, l.range.min, l.range.max);
    if (pos === null) {
      announce(MESSAGES.notAvailable);
      return;
    }
    writePosition(i, pos);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const l = latest.current;
    const k = e.key;
    let handled = true;
    if (k === 'ArrowLeft') goTo(l.active - 1, 'first');
    else if (k === 'ArrowRight') goTo(l.active + 1, 'last');
    else if (k === 'Home') goTo(0, 'first');
    else if (k === 'End') goTo(l.blanks.length - 1, 'last');
    else if (k === 'ArrowUp') step(e.shiftKey ? 7 : 1);
    else if (k === 'ArrowDown') step(e.shiftKey ? -7 : -1);
    else if (k === '+' || k === '=') setSign(1);
    else if (k === '-') setSign(-1);
    else if (k === 'n' || k === 'N') setSign(0);
    else if (k === 'Backspace' || k === 'Delete') clearActive();
    else if (k === ' ') playActive();
    else if (/^[a-gA-G]$/.test(k) && !e.shiftKey) writeLetter(k.toUpperCase() as Letter);
    else handled = false;
    if (handled) e.preventDefault();
  };

  // --- ghost, loupe and pointer ------------------------------------------------------------
  function abortGesture() {
    gestureRef.current = null;
    overlayRef.current?.setGhost(null);
    setLoupe(null);
    loupePos.current = null;
  }

  const showGhost = (g: Gesture, position: number): { x: number; y: number } | null => {
    const d = latest.current.drawn;
    if (!d) return null;
    const system = d.out.model.systems[g.col.system];
    const y = yAtPosition(position, system);
    const ev = latest.current.passage.bars[g.col.event.bar].events[g.col.event.event];
    const hollow = ['breve', 'semibreve', 'minim'].includes(ev.duration.value);
    const sign = latest.current.values[g.blank]?.sign;
    overlayRef.current?.setGhost({
      x: g.col.centreX,
      y,
      position,
      hollow,
      guideX1: g.col.left,
      guideX2: g.col.right,
      sign: sign === null || sign === undefined ? undefined : SIGN_GLYPHS[sign],
    });
    return { x: g.col.centreX, y };
  };

  const placeLoupe = useCallback(() => {
    const el = loupeRef.current;
    const pos = loupePos.current;
    if (!el || !pos) return;
    const above = pos.y >= LOUPE_MIN_ABOVE_PX;
    const cy = above ? pos.y - LOUPE_OFFSET_PX : pos.y + LOUPE_OFFSET_PX;
    const half = LOUPE_SIZE_PX / 2;
    const cx = Math.min(Math.max(pos.x, half), Math.max(half, window.innerWidth - half));
    el.style.left = `${cx - half}px`;
    el.style.top = `${cy - half}px`;
  }, []);
  useLayoutEffect(() => {
    if (loupe) placeLoupe();
  }, [loupe, placeLoupe]);

  useEffect(() => {
    const onBlur = () => abortGesture();
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onBlur);
    };
    // abortGesture only touches refs and setters
  }, []);

  /** The column under a point (units), and which of its blanks a touch means. */
  const hit = (pt: { x: number; y: number }, raw: number): { col: BlankColumn; blank: number } | null => {
    const d = latest.current.drawn;
    if (!d) return null;
    const m = d.out.model;
    const list = blankColumns(m, latest.current.blanks);
    for (const col of list) {
      const sys = m.systems[col.system];
      if (pt.y < sys.top || pt.y > sys.top + sys.height || pt.x < col.left || pt.x >= col.right) continue;
      // A chord with several blanks: an empty one first, else the head nearest to the touch.
      const vals = latest.current.values;
      const empty = col.blanks.find((i) => !vals[i]);
      const blank =
        empty ?? col.blanks.reduce((best, i) => (Math.abs((vals[i]?.position ?? 0) - raw) < Math.abs((vals[best]?.position ?? 0) - raw) ? i : best), col.blanks[0]);
      return { col, blank };
    }
    return null;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (gestureRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const canvas = canvasRef.current;
    const d = latest.current.drawn;
    if (!canvas || !d) return;
    const rect = canvas.getBoundingClientRect();
    const pt = clientToUnits(e.clientX, e.clientY, rect, d.out.model);
    const tmp = d.out.model.systems.find((s) => pt.y >= s.top && pt.y <= s.top + s.height);
    const raw = tmp ? positionAtY(pt.y, tmp) : 0;
    const found = hit(pt, raw);
    if (!found) return;
    const system = d.out.model.systems[found.col.system];
    const position = snapPosition(positionAtY(pt.y, system), null, latest.current.range);
    const g: Gesture = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      rect,
      col: found.col,
      blank: found.blank,
      position,
      moved: false,
    };
    gestureRef.current = g;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* jsdom or a released pointer */
    }
    if (found.blank !== latest.current.active) latest.current.pn?.onChange(latest.current.values, found.blank);
    showGhost(g, position);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    const d = latest.current.drawn;
    if (!g || !d || e.pointerId !== g.pointerId) return;
    const slop = g.pointerType === 'touch' ? SLOP_TOUCH_PX : SLOP_MOUSE_PX;
    if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > slop) g.moved = true;
    if (g.pointerType === 'touch') loupePos.current = { x: e.clientX, y: e.clientY };
    const pt = clientToUnits(e.clientX, e.clientY, g.rect, d.out.model);
    const system = d.out.model.systems[g.col.system];
    g.position = snapPosition(positionAtY(pt.y, system), g.position, latest.current.range);
    const at = showGhost(g, g.position);
    if (g.pointerType === 'touch' && g.moved && at) {
      setLoupe({ gx: at.x, gy: at.y });
      placeLoupe();
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g || e.pointerId !== g.pointerId) return;
    abortGesture();
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      /* nothing captured */
    }
    writePosition(g.blank, g.position);
  };

  // --- text ------------------------------------------------------------------------------------
  const description = useMemo(
    () =>
      describePlaceNotes(
        engines,
        passage,
        blanks,
        values,
        { ...speak, marks },
        { clef: props.show?.clef !== false, keySignature: props.show?.keySignature !== false, timeSignature: props.show?.timeSignature !== false },
      ),
    // passage via its hash; marks, show and blanks via their keys
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [passageHash, blanksKey, valuesKey, marksKey, speak, showKey],
  );

  // --- tools -------------------------------------------------------------------------------------
  const activeNote = values[active] ?? null;
  const tools: { id: ToolId; label: string; glyph: string; pressed?: boolean; disabled?: boolean; group: 'move' | 'sign' }[] = [
    { id: 'prev', label: PLACE_NOTES_LABELS.previous, glyph: '←', group: 'move' },
    { id: 'next', label: PLACE_NOTES_LABELS.next, glyph: '→', group: 'move' },
    { id: 'up', label: PLACE_NOTES_LABELS.up, glyph: '↑', group: 'move' },
    { id: 'down', label: PLACE_NOTES_LABELS.down, glyph: '↓', group: 'move' },
    ...(signsOn
      ? ([
          { id: 'flat', label: PLACE_NOTES_LABELS.flat, glyph: FLAT_GLYPH, pressed: activeNote?.sign === -1, disabled: !activeNote, group: 'sign' },
          { id: 'natural', label: PLACE_NOTES_LABELS.natural, glyph: NATURAL_GLYPH, pressed: activeNote?.sign === 0, disabled: !activeNote, group: 'sign' },
          { id: 'sharp', label: PLACE_NOTES_LABELS.sharp, glyph: SHARP_GLYPH, pressed: activeNote?.sign === 1, disabled: !activeNote, group: 'sign' },
        ] as const)
      : []),
    { id: 'clear', label: PLACE_NOTES_LABELS.clear, glyph: '✕', disabled: !activeNote, group: 'sign' },
  ];
  const toolRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [toolActive, setToolActive] = useState<ToolId>('prev');
  const enabledTools = tools.filter((t) => !t.disabled);
  const rovingId = enabledTools.find((t) => t.id === toolActive)?.id ?? enabledTools[0]?.id;
  const onToolKey = (e: KeyboardEvent<HTMLElement>) => {
    const i = enabledTools.findIndex((t) => t.id === rovingId);
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % enabledTools.length;
    else if (e.key === 'ArrowLeft') n = (i + enabledTools.length - 1) % enabledTools.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = enabledTools.length - 1;
    if (n < 0) return;
    e.preventDefault();
    const id = enabledTools[n].id;
    setToolActive(id);
    toolRefs.current[id]?.focus();
  };
  const runTool = (id: ToolId) => {
    if (id === 'prev') goTo(active - 1, 'first');
    else if (id === 'next') goTo(active + 1, 'last');
    else if (id === 'up') step(1);
    else if (id === 'down') step(-1);
    else if (id === 'flat') setSign(-1);
    else if (id === 'natural') setSign(0);
    else if (id === 'sharp') setSign(1);
    else clearActive();
  };

  const placeholderHeight = 148 * scale;
  const extra = model ? (
    <g data-testid="blank-columns">
      {cols.map((c) => {
        const sys = model.systems[c.system];
        const top = sys.bottomLineY - 40 - 10;
        const h = 40 + 20;
        const anyEmpty = c.blanks.some((i) => !values[i]);
        const anyFilled = c.blanks.some((i) => values[i]);
        const isActive = c.blanks.includes(active);
        // The hit area may reach 44 px; what is drawn stays between the clef area and the bar line.
        const barBox = model.bars.find((b) => b.bar === c.event.bar);
        const vl = barBox ? Math.max(c.left, barBox.noteStartX + 4) : c.left;
        const vr = barBox ? Math.min(c.right, barBox.x + barBox.width - 2) : c.right;
        return (
          <g key={`${c.event.bar}:${c.event.event}`} data-testid="blank-column" data-state={anyEmpty ? 'empty' : 'filled'} data-active={isActive ? 'true' : undefined} data-blank={c.blanks.join(',')}>
            {anyEmpty ? (
              <rect x={vl} y={top} width={vr - vl} height={h} rx={6} fill="var(--stave-accent)" fillOpacity={0.07} stroke="var(--stave-accent)" strokeWidth={1.5} strokeDasharray="4 3" />
            ) : null}
            {anyFilled ? (
              <rect data-testid="placed-bar" x={c.centreX - 10} y={sys.bottomLineY + 12} width={20} height={3.5} rx={1.75} fill="var(--stave-accent)" />
            ) : null}
            {isActive ? <rect data-testid="blank-active" x={vl + 1} y={top - 1} width={vr - vl - 2} height={h + 2} rx={6} fill="none" stroke="var(--stave-accent)" strokeWidth={2} /> : null}
          </g>
        );
      })}
    </g>
  ) : null;

  return (
    <div ref={rootRef} className="mtn-stave" dir="ltr" data-stave-kind="place-notes" aria-busy={!model} style={model ? undefined : { minHeight: placeholderHeight }}>
      <p id={`${uid}-desc`} className="mtn-stave__sr">
        {description.map((seg, i) =>
          seg.lang ? (
            <span key={i} lang={seg.lang}>
              {seg.text}
            </span>
          ) : (
            seg.text
          ),
        )}
      </p>
      <p id={`${uid}-keys`} className="mtn-stave__sr">
        {PLACE_NOTES_HELP}
      </p>
      <div className="mtn-stave__scroll">
        <div
          ref={canvasRef}
          className="mtn-stave__canvas"
          style={model ? { width: model.width * model.scale, height: model.height * model.scale } : { height: placeholderHeight }}
        >
          <div ref={hostRef} className="mtn-stave__notation" aria-hidden="true" />
          {model ? <StaveOverlay uid={uid} model={model} marks={marks} extra={extra} handleRef={overlayRef} /> : null}
          {model ? (
            <div
              className="mtn-stave__surface"
              role="application"
              aria-roledescription={SURFACE_ROLE_DESCRIPTION}
              aria-label={ariaLabel}
              aria-describedby={`${uid}-desc ${uid}-keys`}
              tabIndex={0}
              data-testid="stave-surface"
              onKeyDown={onKeyDown}
              onFocus={(e) => {
                if (e.currentTarget !== e.target) return;
                let visible = true;
                try {
                  visible = e.currentTarget.matches(':focus-visible');
                } catch {
                  /* a DOM without :focus-visible (jsdom) */
                }
                if (visible && blanks[active]) announce(announceBlank(engines, passage, blanks, values, active, speak));
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={abortGesture}
              onLostPointerCapture={abortGesture}
              onContextMenu={(e) => e.preventDefault()}
            >
              {cols.map((c) => {
                const sys = model.systems[c.system];
                return (
                  <div
                    key={`${c.event.bar}:${c.event.event}`}
                    className="mtn-stave__zone"
                    data-testid="blank-zone"
                    style={{ left: c.left * model.scale, width: (c.right - c.left) * model.scale, top: sys.top * model.scale, height: sys.height * model.scale }}
                  />
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
      {loupe ? <StaveLoupe uid={uid} gx={loupe.gx} gy={loupe.gy} svgRef={loupeRef} /> : null}
      <div role="toolbar" aria-label={PLACE_NOTES_LABELS.toolbar} className="mtn-stave__palette mtn-stave__palette--place" onKeyDown={onToolKey}>
        {(['move', 'sign'] as const).map((group) => (
          <div key={group} className="mtn-stave__tool-row" data-group={group}>
            {tools
              .filter((t) => t.group === group)
              .map((t) => (
                <button
                  key={t.id}
                  ref={(el) => {
                    toolRefs.current[t.id] = el;
                  }}
                  type="button"
                  className="mtn-stave__tool"
                  data-group={t.group}
                  data-testid={`pn-${t.id}`}
                  aria-label={t.label}
                  aria-pressed={t.pressed === undefined ? undefined : t.pressed}
                  disabled={t.disabled}
                  tabIndex={t.id === rovingId ? 0 : -1}
                  onPointerDown={(e) => e.preventDefault()}
                  onFocus={() => setToolActive(t.id)}
                  onClick={() => runTool(t.id)}
                >
                  <span aria-hidden="true" className="mtn-stave__glyph">
                    {t.glyph}
                  </span>
                </button>
              ))}
          </div>
        ))}
      </div>
      <div className="mtn-stave__sr" aria-live="polite" aria-atomic="true" data-testid="stave-live">
        {live}
      </div>
    </div>
  );
}
