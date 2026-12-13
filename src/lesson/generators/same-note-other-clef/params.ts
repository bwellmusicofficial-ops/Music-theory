import { z } from 'zod';

/** docs/generators-grade-1.md 3.8; `ask` and `range` from docs/generators-grades-2-3.md 5.3 */
export interface SameNoteOtherClefParams {
  from?: 'treble' | 'bass' | 'either';
  /** 2 to 4, default 3. For `ask: 'higher'` only 2 (the default) is allowed. */
  options?: number;
  /** Default 'same' (the Grade 1 question). 'higher': which of two notes sounds higher. 'write': place-notes, write the notes at the same pitch in the other clef. */
  ask?: 'same' | 'higher' | 'write';
  /** Notes both clefs can show. Default 'two-ledger' (A3 to E4). */
  range?: 'two-ledger' | 'three-ledger';
  /** `ask: 'write'` only: how many notes to rewrite, 1 to 4. Default 1. */
  notes?: number;
}

export const paramsSchema: z.ZodType<SameNoteOtherClefParams> = z
  .strictObject({
    from: z.enum(['treble', 'bass', 'either']).default('either'),
    options: z.number().int().min(2).max(4).optional(),
    ask: z.enum(['same', 'higher', 'write']).default('same'),
    range: z.enum(['two-ledger', 'three-ledger']).default('two-ledger'),
    notes: z.number().int().min(1).max(4).optional(),
  })
  .superRefine((p, ctx) => {
    if (p.notes !== undefined && p.ask !== 'write') {
      ctx.addIssue({ code: 'custom', path: ['notes'], message: '`notes` is for `ask: "write"`' });
    }
    if (p.ask === 'write' && p.options !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: '`ask: "write"` has no options to choose from: leave `options` out' });
    }
    // The spec's third option ("They are the same note", text) cannot sit beside two staves:
    // a multiple-choice question must use one kind of face for every option.
    if (p.ask === 'higher' && p.options !== undefined && p.options !== 2) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: '`ask: "higher"` shows exactly two notes: leave `options` out or use 2' });
    }
  });
