import { z } from 'zod';
import { expression } from '@/engine/expression';
import { wordKind } from '@/engine/expression/words';
import { rhythm } from '@/engine/rhythm';
import { pitch } from '@/engine/pitch';
import type { Bar, Passage, ScoreEvent, TimeSignature } from '@/engine/types';
import { barSchema, expressionSchema, timeSchema } from '@/lesson/questions/face-view/face-schema';
import type { TapRhythmPayload } from './types';

const isCompound = (time: TimeSignature): boolean => {
  try {
    return rhythm.metreKind(time) === 'compound';
  } catch {
    return false;
  }
};

const spell = (event: ScoreEvent & { kind: 'note' }) =>
  event.pitches.map((p) => pitch.formatPitch(p)).sort().join('|');

/** Fastest tempo at which learners tap triplets, and the compound-time range (owner ruling 16). */
const MAX_TRIPLET_BPM = 72;
const COMPOUND_BPM = { min: 50, max: 66 };

/** Every tuplet in the bar must be a complete quaver triplet (3:2) starting on a crotchet, in simple time. */
function checkTriplets(bar: Bar, time: TimeSignature, barIndex: number, ctx: z.RefinementCtx): void {
  const compound = rhythm.metreKind(time) === 'compound';
  const grouped = new Set<number>();
  for (const group of rhythm.tupletGroups(bar)) {
    const at = ['bars', barIndex, 'events', group.from, 'duration', 'tuplet'];
    for (let i = group.from; i <= group.to; i += 1) grouped.add(i);
    if (!group.complete) {
      ctx.addIssue({ code: 'custom', path: at, message: `Bar ${barIndex + 1}: a tuplet group is not complete (a triplet is three quavers in the time of two)` });
    } else if (group.actual !== 3 || group.normal !== 2 || group.unit !== 'quaver') {
      ctx.addIssue({ code: 'custom', path: at, message: 'Only quaver triplets (three quavers in the time of two) are supported in tap-rhythm: other tuplets are read, not tapped' });
    } else if (compound) {
      ctx.addIssue({ code: 'custom', path: at, message: 'Triplets are not supported in compound time in tap-rhythm' });
    } else {
      const before = rhythm.eventsLength(bar.events.slice(0, group.from));
      const onCrotchet = (before.n * 4) % before.d === 0;
      if (!onCrotchet) {
        ctx.addIssue({ code: 'custom', path: at, message: 'A quaver triplet must start on a crotchet beat in tap-rhythm' });
      }
    }
  }
  bar.events.forEach((event, i) => {
    if (event.duration.tuplet && !grouped.has(i)) {
      ctx.addIssue({ code: 'custom', path: ['bars', barIndex, 'events', i, 'duration', 'tuplet'], message: 'Tuplet notes must be written as whole groups' });
    }
  });
}

/** docs/question-payloads.md 2.6 "Validation" and the passage rules in 1.3. */
export const payloadSchema: z.ZodType<TapRhythmPayload> = z
  .strictObject({
    time: timeSchema,
    bars: z.array(barSchema).min(1).max(4),
    bpm: z.number().int().min(50).max(120),
    countInBars: z.union([z.literal(1), z.literal(2)]).default(1),
    showNotation: z.boolean(),
    listenFirst: z.boolean(),
    toleranceMs: z.number().min(60).max(250).default(150),
    /** Only so that tempo changes can be refused with a reason; the pad ignores the rest of it. */
    expression: expressionSchema.optional(),
  })
  .superRefine((payload, ctx) => {
    try {
      rhythm.beatLength(payload.time);
    } catch {
      ctx.addIssue({ code: 'custom', path: ['time'], message: 'This time signature has no felt beat the pad can click' });
    }
    // Expression the tap scorer does not understand (docs/expression.md section 3): it expects every
    // note at its written time at one steady tempo, once through the bars in order.
    const SCORER = 'the tap scorer expects every note at its written time at one steady tempo';
    payload.bars.forEach((bar, index) => {
      const signs = (['repeatStart', 'endBarline', 'marker'] as const).filter((key) => bar[key] !== undefined);
      if (signs.length > 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['bars', index, signs[0]],
          message: `Repeat signs and markers (${signs.join(', ')}) are not supported in tap-rhythm: ${SCORER} and plays the bars once, in order`,
        });
      }
      bar.events.forEach((event, eventIndex) => {
        if (event.fermata) {
          ctx.addIssue({
            code: 'custom',
            path: ['bars', index, 'events', eventIndex, 'fermata'],
            message: `Fermatas are not supported in tap-rhythm: ${SCORER}, and a pause would hold the music back`,
          });
        }
      });
    });
    if (payload.expression?.tempoChanges?.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['expression', 'tempoChanges'],
        message: `Tempo changes are not supported in tap-rhythm: ${SCORER}`,
      });
    }
    for (const key of ['voltas', 'ottava'] as const) {
      if (payload.expression?.[key]?.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['expression', key],
          message: `${key === 'voltas' ? 'First- and second-time bars' : '8va signs'} are not supported in tap-rhythm: ${SCORER}`,
        });
      }
    }
    (payload.expression?.words ?? []).forEach((word, index) => {
      if (['rit', 'rall', 'accel'].includes(wordKind(word.text) ?? '')) {
        ctx.addIssue({
          code: 'custom',
          path: ['expression', 'words', index],
          message: `The words "${word.text}" change the tempo, which is not supported in tap-rhythm: ${SCORER}`,
        });
      }
    });
    if (payload.expression) {
      const asPassage = {
        clef: 'treble',
        key: { tonic: { letter: 'C', accidental: 0 }, mode: 'major' },
        time: payload.time,
        bars: payload.bars,
        expression: payload.expression,
      } as Passage;
      for (const message of expression.validateExpression(asPassage)) {
        ctx.addIssue({ code: 'custom', path: ['expression'], message });
      }
    }
    payload.bars.forEach((bar, index) => {
      // Tuplets: only whole quaver triplets that start on a crotchet (owner ruling 15), and nothing shorter
      // than a semiquaver (ruling 16: never demisemiquavers).
      bar.events.forEach((event, eventIndex) => {
        if (event.duration.value === 'demisemiquaver') {
          ctx.addIssue({
            code: 'custom',
            path: ['bars', index, 'events', eventIndex, 'duration', 'value'],
            message: 'Demisemiquavers are not supported in tap-rhythm: they are read, not tapped',
          });
        }
      });
      if (bar.events.some((event) => event.duration.tuplet)) {
        try {
          checkTriplets(bar as Bar, payload.time, index, ctx);
        } catch {
          // The bar itself is invalid (duration or time): the length check below reports it.
        }
      }
      const check = rhythm.checkBarLength(bar as Bar, payload.time);
      if (check.status !== 'complete') {
        ctx.addIssue({
          code: 'custom',
          path: ['bars', index],
          message: `Bar ${index + 1} is ${check.status}: every bar must be exactly full`,
        });
      }
    });
    // Tapping speeds (owner ruling 16): triplets at 72 or slower, compound time 50 to 66.
    if (payload.bars.some((bar) => bar.events.some((event) => event.duration.tuplet)) && payload.bpm > MAX_TRIPLET_BPM) {
      ctx.addIssue({ code: 'custom', path: ['bpm'], message: `Triplets are tapped at ${MAX_TRIPLET_BPM} beats a minute or slower` });
    }
    if (isCompound(payload.time) && (payload.bpm < COMPOUND_BPM.min || payload.bpm > COMPOUND_BPM.max)) {
      ctx.addIssue({ code: 'custom', path: ['bpm'], message: `Compound time is tapped at ${COMPOUND_BPM.min} to ${COMPOUND_BPM.max} dotted crotchet beats a minute` });
    }
    const events = payload.bars.flatMap((bar) => bar.events);
    if (!events.some((event) => event.kind === 'note')) {
      ctx.addIssue({ code: 'custom', path: ['bars'], message: 'The rhythm needs at least one note to tap' });
    }
    events.forEach((event, index) => {
      if (event.kind !== 'note' || !event.tieToNext) return;
      const next = events[index + 1];
      if (!next || next.kind !== 'note' || spell(next as ScoreEvent & { kind: 'note' }) !== spell(event as ScoreEvent & { kind: 'note' })) {
        ctx.addIssue({
          code: 'custom',
          path: ['bars'],
          message: `Tied note ${index + 1} must be followed by a note with the same pitches`,
        });
      }
    });
    if (!payload.showNotation && !payload.listenFirst) {
      ctx.addIssue({
        code: 'custom',
        path: ['showNotation'],
        message: 'At least one of `showNotation` and `listenFirst` must be true',
      });
    }
  });
