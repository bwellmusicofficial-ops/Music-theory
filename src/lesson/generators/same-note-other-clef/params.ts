import { z } from 'zod';

/** docs/generators-grade-1.md 3.8; `ask` and `range` from docs/generators-grades-2-3.md 5.3 */
export interface SameNoteOtherClefParams {
  from?: 'treble' | 'bass' | 'either';
  /** 2 to 4, default 3. For `ask: 'higher'` only 2 (the default) is allowed. */
  options?: number;
  /** Default 'same' (the Grade 1 question). 'write' (place-notes) waits for the place-notes question type. */
  ask?: 'same' | 'higher';
  /** Notes both clefs can show. Default 'two-ledger' (A3 to E4). */
  range?: 'two-ledger' | 'three-ledger';
}

export const paramsSchema: z.ZodType<SameNoteOtherClefParams> = z
  .strictObject({
    from: z.enum(['treble', 'bass', 'either']).default('either'),
    options: z.number().int().min(2).max(4).optional(),
    ask: z.enum(['same', 'higher']).default('same'),
    range: z.enum(['two-ledger', 'three-ledger']).default('two-ledger'),
  })
  .superRefine((p, ctx) => {
    // The spec's third option ("They are the same note", text) cannot sit beside two staves:
    // a multiple-choice question must use one kind of face for every option.
    if (p.ask === 'higher' && p.options !== undefined && p.options !== 2) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: '`ask: "higher"` shows exactly two notes: leave `options` out or use 2' });
    }
  });
