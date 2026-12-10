import { z } from 'zod';

/** docs/generators-grades-2-3.md 5.4 */
export interface ChooseClefParams {
  /** Stave positions -4 to 12 ('two-ledger', the default) or -6 to 14 ('three-ledger'). */
  range?: 'two-ledger' | 'three-ledger';
}

export const paramsSchema: z.ZodType<ChooseClefParams> = z.strictObject({
  range: z.enum(['two-ledger', 'three-ledger']).default('two-ledger'),
});
